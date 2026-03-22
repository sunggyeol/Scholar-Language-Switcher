// ScholarLang — Persistent language switcher for Google Scholar

const LANGUAGES = [
  { code: "en",    label: "English" },
  { code: "ko",    label: "한국어" },
  { code: "ja",    label: "日本語" },
  { code: "zh-CN", label: "中文（简体）" },
  { code: "zh-TW", label: "中文（繁體）" },
  { code: "de",    label: "Deutsch" },
  { code: "fr",    label: "Français" },
  { code: "es",    label: "Español" },
  { code: "pt-BR", label: "Português (Brasil)" },
  { code: "pt-PT", label: "Português (Portugal)" },
  { code: "it",    label: "Italiano" },
  { code: "nl",    label: "Nederlands" },
  { code: "ru",    label: "Русский" },
  { code: "pl",    label: "Polski" },
  { code: "tr",    label: "Türkçe" },
  { code: "ar",    label: "العربية" },
  { code: "hi",    label: "हिन्दी" },
  { code: "th",    label: "ไทย" },
  { code: "vi",    label: "Tiếng Việt" },
  { code: "sv",    label: "Svenska" },
];

const REDIRECT_COOLDOWN_MS = 3000;
const COOLDOWN_KEY = "gs_lang_redirect_ts";

// ── Anti-loop guard ─────────────────────────────────

function isWithinCooldown() {
  const last = sessionStorage.getItem(COOLDOWN_KEY);
  if (!last) return false;
  return Date.now() - parseInt(last, 10) < REDIRECT_COOLDOWN_MS;
}

function markRedirect() {
  sessionStorage.setItem(COOLDOWN_KEY, String(Date.now()));
}

// ── URL helpers ─────────────────────────────────────

function getCurrentHl() {
  return new URL(location.href).searchParams.get("hl");
}

function buildRedirectUrl(lang) {
  const url = new URL(location.href);
  url.searchParams.set("hl", lang);
  return url.toString();
}

// ── Redirect engine ─────────────────────────────────

function tryRedirect(preferredLang) {
  if (!preferredLang) return; // first-time user — no preference yet
  if (isWithinCooldown()) return;

  const currentHl = getCurrentHl();
  if (currentHl === preferredLang) return; // already correct

  markRedirect();
  location.replace(buildRedirectUrl(preferredLang));
}

// ── Dropdown UI ─────────────────────────────────────

function getLabelForCode(code) {
  const entry = LANGUAGES.find((l) => l.code === code);
  return entry ? entry.label : code;
}

function createDropdown(currentLang) {
  const wrapper = document.createElement("div");
  wrapper.id = "gs_lang_switcher";

  const btn = document.createElement("button");
  btn.id = "gs_lang_btn";
  btn.setAttribute("aria-haspopup", "true");
  btn.setAttribute("aria-expanded", "false");
  btn.textContent = currentLang ? getLabelForCode(currentLang) : "Language";

  const menu = document.createElement("div");
  menu.id = "gs_lang_menu";
  menu.setAttribute("role", "menu");

  for (const lang of LANGUAGES) {
    const item = document.createElement("div");
    item.className = "gs_lang_item";
    item.setAttribute("role", "menuitem");
    item.setAttribute("tabindex", "-1");
    item.dataset.lang = lang.code;
    item.textContent = lang.label;

    if (lang.code === currentLang) {
      item.classList.add("gs_lang_active");
    }

    item.addEventListener("mousedown", (e) => {
      const rect = item.getBoundingClientRect();
      item.style.setProperty("--ripple-x", ((e.clientX - rect.left) / rect.width * 100) + "%");
      item.style.setProperty("--ripple-y", ((e.clientY - rect.top) / rect.height * 100) + "%");
    });
    item.addEventListener("click", () => selectLanguage(lang.code));
    menu.appendChild(item);
  }

  // Toggle menu on button click
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = menu.classList.toggle("gs_lang_open");
    btn.setAttribute("aria-expanded", String(isOpen));
  });

  // Close menu when clicking outside
  document.addEventListener("click", () => {
    menu.classList.remove("gs_lang_open");
    btn.setAttribute("aria-expanded", "false");
  });

  // Keyboard navigation
  btn.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      menu.classList.remove("gs_lang_open");
      btn.setAttribute("aria-expanded", "false");
      btn.focus();
    }
  });

  wrapper.appendChild(btn);
  wrapper.appendChild(menu);
  return wrapper;
}

function injectDropdown(currentLang) {
  // Avoid duplicate injection
  if (document.getElementById("gs_lang_switcher")) return;

  const anchor = document.getElementById("gs_hdr_act");
  if (!anchor) return; // header not found — bail

  const dropdown = createDropdown(currentLang);
  anchor.parentNode.insertBefore(dropdown, anchor);
}

// ── Language selection ──────────────────────────────

function selectLanguage(langCode) {
  chrome.storage.sync.set({ preferredLang: langCode }, () => {
    markRedirect(); // prevent the redirect engine from fighting us
    location.assign(buildRedirectUrl(langCode));
  });
}

// ── Main ────────────────────────────────────────────

chrome.storage.sync.get("preferredLang", ({ preferredLang }) => {
  // Step 1: Try redirect if language is wrong
  const currentHl = getCurrentHl();
  if (preferredLang && currentHl !== preferredLang && !isWithinCooldown()) {
    markRedirect();
    location.replace(buildRedirectUrl(preferredLang));
    return; // page will reload — no need to inject UI
  }

  // Step 2: Inject dropdown (page is in correct language or no preference)
  const activeLang = preferredLang || currentHl || null;
  injectDropdown(activeLang);
});
