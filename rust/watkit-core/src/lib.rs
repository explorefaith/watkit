//! WatKit compute core.
//!
//! The TypeScript counterpart lives in `src/lib/rust/watkit-core.ts`.
//! Every function here is a pure string -> string transform so the same
//! code runs in Node (API routes, tests) and in the browser (CSV import).
//!
//! ABI (no wasm-bindgen, so the module stays small):
//!   watkit_alloc(len) -> ptr          caller writes UTF-8 bytes here
//!   parse_contact_csv(ptr, len) -> u64
//!   dedupe_phones(ptr, len) -> u64
//!
//! A u64 result packs `(ptr << 32) | total_len`. The buffer at `ptr` is
//! `[cap: u32 LE][cap: u32 LE][utf8 bytes...]`, so the JS side can read
//! the payload length, copy it out, and free the exact allocation with
//! `watkit_dealloc(ptr, total_len)`.

const RESULT_HEADER: usize = 8;

#[no_mangle]
pub extern "C" fn watkit_alloc(len: usize) -> *mut u8 {
    if len == 0 {
        return std::ptr::null_mut();
    }
    let boxed: Box<[u8]> = vec![0u8; len].into_boxed_slice();
    Box::into_raw(boxed) as *mut u8
}

#[no_mangle]
pub extern "C" fn watkit_dealloc(ptr: *mut u8, len: usize) {
    if ptr.is_null() || len == 0 {
        return;
    }
    unsafe {
        drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len)));
    }
}

/// Free a buffer handed back by one of the `-> u64` exports.
#[no_mangle]
pub extern "C" fn watkit_free_result(packed: u64) {
    let ptr = (packed >> 32) as usize as *mut u8;
    let total = (packed & 0xffff_ffff) as usize;
    if ptr.is_null() || total < RESULT_HEADER {
        return;
    }
    unsafe {
        drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, total)));
    }
}

fn read_input(ptr: *const u8, len: usize) -> String {
    if ptr.is_null() || len == 0 {
        return String::new();
    }
    let bytes = unsafe { std::slice::from_raw_parts(ptr, len) };
    String::from_utf8_lossy(bytes).into_owned()
}

fn out_string(s: String) -> u64 {
    let bytes = s.into_bytes();
    let cap = bytes.len();
    let total = RESULT_HEADER + cap;

    let mut buf = Vec::<u8>::with_capacity(total);
    buf.extend_from_slice(&(cap as u32).to_le_bytes());
    buf.extend_from_slice(&(cap as u32).to_le_bytes());
    buf.extend_from_slice(&bytes);

    let boxed = buf.into_boxed_slice();
    debug_assert_eq!(boxed.len(), total);
    let ptr = Box::into_raw(boxed) as *mut u8;
    ((ptr as u64) << 32) | (total as u64)
}

// ------------------------------------------------------------------
// JSON helpers
// ------------------------------------------------------------------

fn push_json_string(out: &mut String, value: &str) {
    out.push('"');
    for ch in value.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{08}' => out.push_str("\\b"),
            '\u{0c}' => out.push_str("\\f"),
            c if (c as u32) < 0x20 => {
                out.push_str("\\u00");
                out.push(hex_digit((c as u32) >> 4));
                out.push(hex_digit((c as u32) & 0xf));
            }
            c => out.push(c),
        }
    }
    out.push('"');
}

fn hex_digit(nibble: u32) -> char {
    match nibble {
        0..=9 => char::from(b'0' + nibble as u8),
        _ => char::from(b'a' + (nibble as u8 - 10)),
    }
}

// ------------------------------------------------------------------
// Contacts CSV
// ------------------------------------------------------------------

fn strip_quotes(value: &str) -> String {
    value
        .chars()
        .filter(|c| *c != '"' && *c != '\'')
        .collect()
}

fn split_lines(text: &str) -> Vec<&str> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }
    trimmed
        .split('\n')
        .map(|line| line.strip_suffix('\r').unwrap_or(line))
        .collect()
}

fn parse_csv_line(line: &str) -> Vec<String> {
    let mut values = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;

    for ch in line.chars() {
        if ch == '"' {
            in_quotes = !in_quotes;
        } else if ch == ',' && !in_quotes {
            values.push(current.trim().to_string());
            current.clear();
        } else {
            current.push(ch);
        }
    }
    values.push(current.trim().to_string());
    values
}

fn tag_names(value: &str) -> Vec<String> {
    let mut seen: Vec<String> = Vec::new();
    let mut names: Vec<String> = Vec::new();

    for part in value.split([';', ',']) {
        let name = part.trim();
        if name.is_empty() {
            continue;
        }
        let key = name.to_lowercase();
        if seen.contains(&key) {
            continue;
        }
        seen.push(key);
        names.push(name.to_string());
    }

    names
}

struct CsvRow {
    phone: String,
    name: Option<String>,
    email: Option<String>,
    company: Option<String>,
    tags: Vec<String>,
}

fn cell_value(values: &[String], index: Option<usize>) -> Option<String> {
    let idx = index?;
    values.get(idx).map(|v| strip_quotes(v).trim().to_string())
}

fn non_empty(value: Option<String>) -> Option<String> {
    match value {
        Some(v) if !v.is_empty() => Some(v),
        _ => None,
    }
}

fn parse_contact_rows(text: &str) -> (Vec<CsvRow>, bool, bool, bool) {
    let lines = split_lines(text);
    if lines.len() < 2 {
        return (Vec::new(), false, false, false);
    }

    let headers: Vec<String> = lines[0]
        .split(',')
        .map(|h| strip_quotes(h.trim()).to_lowercase())
        .collect();

    let find = |name: &str| headers.iter().position(|h| h == name);

    let phone_idx = match find("phone") {
        Some(idx) => idx,
        None => return (Vec::new(), false, false, false),
    };
    let name_idx = find("name");
    let email_idx = find("email");
    let company_idx = find("company");
    let tags_idx = find("tags");

    let mut rows = Vec::new();
    for line in lines.iter().skip(1) {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let values = parse_csv_line(line);
        let phone = cell_value(&values, Some(phone_idx)).unwrap_or_default();

        rows.push(CsvRow {
            phone,
            name: non_empty(cell_value(&values, name_idx)),
            email: non_empty(cell_value(&values, email_idx)),
            company: non_empty(cell_value(&values, company_idx)),
            tags: match tags_idx {
                Some(idx) => tag_names(&cell_value(&values, Some(idx)).unwrap_or_default()),
                None => Vec::new(),
            },
        });
    }

    (rows, true, tags_idx.is_some(), company_idx.is_some())
}

fn rows_to_json(rows: &[CsvRow], has_phone: bool, has_tags: bool, has_company: bool) -> String {
    let mut out = String::with_capacity(rows.len() * 64 + 64);
    out.push_str("{\"rows\":[");
    for (i, row) in rows.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        out.push_str("{\"phone\":");
        push_json_string(&mut out, &row.phone);
        if let Some(name) = &row.name {
            out.push_str(",\"name\":");
            push_json_string(&mut out, name);
        }
        if let Some(email) = &row.email {
            out.push_str(",\"email\":");
            push_json_string(&mut out, email);
        }
        if let Some(company) = &row.company {
            out.push_str(",\"company\":");
            push_json_string(&mut out, company);
        }
        out.push_str(",\"tagNames\":[");
        for (j, tag) in row.tags.iter().enumerate() {
            if j > 0 {
                out.push(',');
            }
            push_json_string(&mut out, tag);
        }
        out.push_str("]}");
    }
    out.push_str("],\"hasPhoneColumn\":");
    out.push_str(if has_phone { "true" } else { "false" });
    out.push_str(",\"hasTagsColumn\":");
    out.push_str(if has_tags { "true" } else { "false" });
    out.push_str(",\"hasCompanyColumn\":");
    out.push_str(if has_company { "true" } else { "false" });
    out.push('}');
    out
}

#[no_mangle]
pub extern "C" fn parse_contact_csv(ptr: *const u8, len: usize) -> u64 {
    let text = read_input(ptr, len);
    let (rows, has_phone, has_tags, has_company) = parse_contact_rows(&text);
    out_string(rows_to_json(&rows, has_phone, has_tags, has_company))
}

// ------------------------------------------------------------------
// Phone de-duplication
// ------------------------------------------------------------------

fn is_valid_e164(digits: &str) -> bool {
    let bytes = digits.as_bytes();
    if bytes.len() < 8 || bytes.len() > 15 {
        return false;
    }
    bytes[0].is_ascii_digit() && bytes[0] != b'0' && bytes.iter().all(u8::is_ascii_digit)
}

fn parse_international_phone(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    let mut compact = String::with_capacity(trimmed.len());
    for ch in trimmed.chars() {
        match ch {
            c if c.is_whitespace() => {}
            '(' | ')' | '.' | '-' => {}
            c => compact.push(c),
        }
    }

    let digits = compact.strip_prefix('+')?;
    if !is_valid_e164(digits) {
        return None;
    }
    Some(digits.to_string())
}

fn dedupe_to_json(phones: &[&str]) -> String {
    let mut seen: Vec<String> = Vec::new();
    let mut keep: Vec<usize> = Vec::new();
    let mut duplicates = 0usize;
    let mut invalid = 0usize;

    for (index, phone) in phones.iter().enumerate() {
        match parse_international_phone(phone) {
            None => invalid += 1,
            Some(key) => {
                if seen.contains(&key) {
                    duplicates += 1;
                } else {
                    seen.push(key);
                    keep.push(index);
                }
            }
        }
    }

    let mut out = String::with_capacity(keep.len() * 8 + 48);
    out.push_str("{\"keep\":[");
    for (i, index) in keep.iter().enumerate() {
        if i > 0 {
            out.push(',');
        }
        out.push_str(&index.to_string());
    }
    out.push_str("],\"duplicates\":");
    out.push_str(&duplicates.to_string());
    out.push_str(",\"invalid\":");
    out.push_str(&invalid.to_string());
    out.push('}');
    out
}

#[no_mangle]
pub extern "C" fn dedupe_phones(ptr: *const u8, len: usize) -> u64 {
    let text = read_input(ptr, len);
    if text.is_empty() {
        return out_string("{\"keep\":[],\"duplicates\":0,\"invalid\":0}".to_string());
    }
    let phones: Vec<&str> = text.split('\n').collect();
    out_string(dedupe_to_json(&phones))
}

// ------------------------------------------------------------------
// Tests
// ------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_basic_contacts_csv() {
        let csv = "phone,name,email,tags\n+15550100,Ann,ann@example.com,VIP;vip;Lead\n+15550101,Bob,,,,\n";
        let (rows, has_phone, has_tags, has_company) = parse_contact_rows(csv);
        assert!(has_phone);
        assert!(has_tags);
        assert!(!has_company);
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].phone, "+15550100");
        assert_eq!(rows[0].name.as_deref(), Some("Ann"));
        assert_eq!(rows[0].tags, vec!["VIP", "Lead"]);
        assert_eq!(rows[1].phone, "+15550101");
        assert_eq!(rows[1].email, None);
    }

    #[test]
    fn handles_quoted_cells() {
        let csv = "phone,name\n+15550100,\"Doe, Jane\"\n";
        let (rows, _, _, _) = parse_contact_rows(csv);
        assert_eq!(rows[0].name.as_deref(), Some("Doe, Jane"));
    }

    #[test]
    fn missing_phone_column_is_flagged() {
        let (rows, has_phone, _, _) = parse_contact_rows("name,email\nAnn,a@b.c\n");
        assert!(rows.is_empty());
        assert!(!has_phone);
    }

    #[test]
    fn keeps_rows_with_blank_phone_for_invalid_counting() {
        let (rows, has_phone, _, _) = parse_contact_rows("phone,name\n,NoNumber\n");
        assert!(has_phone);
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].phone, "");
    }

    #[test]
    fn dedupes_on_international_format() {
        let phones = vec!["+1 555 0100", "+15550100", "15550100", "+1 555 0101"];
        let json = dedupe_to_json(&phones);
        assert_eq!(
            json,
            "{\"keep\":[0,3],\"duplicates\":1,\"invalid\":1}"
        );
    }

    #[test]
    fn rejects_short_and_leading_zero_numbers() {
        assert_eq!(parse_international_phone("+0123456789"), None);
        assert_eq!(parse_international_phone("+123"), None);
        assert_eq!(
            parse_international_phone("+370 (639) 49-836").as_deref(),
            Some("37063949836")
        );
    }

    // The packed result keeps the pointer in the high 32 bits, so it is
    // only decodable when pointers are 32-bit (wasm32) — the ABI's only
    // target. On a 64-bit host pointer the high half is truncated.
    #[cfg(target_arch = "wasm32")]
    #[test]
    fn round_trips_result_buffer() {
        let packed = out_string("hello".to_string());
        let ptr = (packed >> 32) as *const u8;
        let cap = unsafe { (ptr as *const u32).read_unaligned() } as usize;
        assert_eq!(cap, 5);
        let text = unsafe { std::str::from_utf8(std::slice::from_raw_parts(ptr.add(8), cap)) };
        assert_eq!(text.unwrap(), "hello");
        watkit_free_result(packed);
    }
}
