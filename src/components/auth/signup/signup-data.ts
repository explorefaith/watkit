// Shared signup-wizard data: the persistent form state shape, the
// compact country/language lists and the same validation helpers the
// wizard has always used. Split out so the presentational stage forms
// can import values without a circular dependency on the wizard.

export interface WizardData {
  firstName: string;
  lastName: string;
  username: string;
  dob: string;
  gender: string;
  email: string;
  password: string;
  confirmPassword: string;
  whatsappDial: string;
  whatsapp: string;
  avatar: File | null;
  avatarPreview: string | null;
  country: string;
  language: string;
  emailUpdates: boolean;
}

export const INITIAL: WizardData = {
  firstName: "",
  lastName: "",
  username: "",
  dob: "",
  gender: "pnts",
  email: "",
  password: "",
  confirmPassword: "",
  whatsappDial: "+880",
  whatsapp: "",
  avatar: null,
  avatarPreview: null,
  country: "",
  language: "",
  emailUpdates: false,
};

// Compact dial-code list — Bangladesh first (the app's birthplace),
// then the markets a self-hosted WhatsApp CRM is most likely to run in.
export const COUNTRIES: Array<{ dial: string; name: string }> = [
  { dial: "+880", name: "Bangladesh 🇧🇩" },
  { dial: "+91", name: "India 🇮🇳" },
  { dial: "+92", name: "Pakistan 🇵🇰" },
  { dial: "+971", name: "UAE 🇦🇪" },
  { dial: "+966", name: "Saudi Arabia 🇸🇦" },
  { dial: "+60", name: "Malaysia 🇲🇾" },
  { dial: "+65", name: "Singapore 🇸🇬" },
  { dial: "+62", name: "Indonesia 🇮🇩" },
  { dial: "+44", name: "United Kingdom 🇬🇧" },
  { dial: "+1", name: "United States / Canada 🇺🇸" },
  { dial: "+49", name: "Germany 🇩🇪" },
  { dial: "+33", name: "France 🇫🇷" },
  { dial: "+34", name: "Spain 🇪🇸" },
  { dial: "+351", name: "Portugal 🇵🇹" },
  { dial: "+39", name: "Italy 🇮🇹" },
  { dial: "+31", name: "Netherlands 🇳🇱" },
  { dial: "+46", name: "Sweden 🇸🇪" },
  { dial: "+55", name: "Brazil 🇧🇷" },
  { dial: "+82", name: "South Korea 🇰🇷" },
  { dial: "+81", name: "Japan 🇯🇵" },
  { dial: "+61", name: "Australia 🇦🇺" },
  { dial: "+90", name: "Türkiye 🇹🇷" },
  { dial: "+20", name: "Egypt 🇪🇬" },
  { dial: "+234", name: "Nigeria 🇳🇬" },
];

export const LANGUAGES: Array<{ value: string; label: string }> = [
  { value: "en", label: "English" },
  { value: "ko", label: "한국어" },
  { value: "pt", label: "Português (BR)" },
  { value: "es", label: "Español" },
];

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function ageFromDob(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
}
