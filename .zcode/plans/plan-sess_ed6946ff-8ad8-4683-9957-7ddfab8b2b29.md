## Context
আগের uncommitted signup redesign ও inbox “New message” flow শেষ করতে হবে। নিশ্চিত সমস্যা: signup-এর তিনটি hardcoded English label, OTP copy-তে ভুল digit count, OTP auto-focus/count mismatch, এবং inbox button-এর ভুল translation namespace। নতুন design ও আপনার অন্য পরিবর্তন অক্ষত রাখা হবে।

## কাজের পরিকল্পনা
1. **Signup ও translations** — `src/components/auth/signup/stage-forms.tsx`, `src/components/auth/signup-wizard.tsx` এবং চারটি `messages/*.json` catalog-এ Email/Password/Confirm password-এর existing translated labels ব্যবহার করব। OTP-এর লেখা digit-count-neutral করব, যাতে ৬ ও ৮—দুই ধরনের emailed code-এর সঙ্গেই মেলে।
2. **OTP আচরণ** — এক digit লিখলে পরের box-এ focus, full-code paste করলে ৬–৮ box ও stored digits একই দৈর্ঘ্যে রাখা, overflow আটকানো, backspace/arrow navigation এবং verify gating ঠিক করব। প্রয়োজনীয় ছোট pure helper ও Vitest regression test যোগ করব; auth flow নতুন করে লিখব না।
3. **Inbox integration** — `src/components/inbox/conversation-list.tsx`-এ সঠিক translator ও existing `useAuth().canSendMessages` gate ব্যবহার করব। `new-conversation-dialog.tsx`-এ account-scoped debounced contact search-এর জন্য `src/lib/contacts/search-filter.ts` এবং duplicate recovery-এর জন্য `src/lib/contacts/dedupe.ts` reuse করব। Loading/error/empty state আলাদা করব।
4. **Send lifecycle** — dialog ও `template-picker.tsx`-এ pending অবস্থায় duplicate action/close আটকাব; failed send-এর values রেখে retry সম্ভব করব। সফল send-এর পরে existing inbox refresh/selection path ব্যবহার করব; প্রয়োজন হলে send response-এ backward-compatible `conversation_id` যোগ করে route test আপডেট করব। বর্তমান template payload contract ও media filtering রাখা হবে।

## Verification
- Fix করার আগে targeted tests/typecheck দিয়ে baseline নেব; regression tests দিয়ে OTP, search/dedupe ও send response/lifecycle-এর সংশ্লিষ্ট logic যাচাই করব।
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` চালাব; আগের unrelated failure থাকলে আলাদা করে জানাব।
- Local app ব্রাউজারে খুলে signup-এর labels, stage navigation, OTP typing/paste এবং desktop/mobile layout দেখব। Inbox সম্ভব হলে isolated/stubbed flow-তে পরীক্ষা করব; authenticated test setup না থাকলে সেই সীমাবদ্ধতা স্পষ্ট জানাব।
- কোনো real WhatsApp message, production account/contact write, commit বা push করব না।