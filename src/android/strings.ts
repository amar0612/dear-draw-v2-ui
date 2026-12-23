/** Translated strings outside the results pages that this app uses. */
const ALSO: readonly string[] = ["lang.button", "lang.title", "menu.languageText", "nav.home", "nav.history", "set.title", "shell.brandSub", "shell.home", "shell.skip"];

/** The results pages ("r.") and this app's own ("an.") strings ship, plus those above. The build drops all others, so no wording for later features ships. */
export const isAndroidString = (key: string) => /^(r|an)\./.test(key) || ALSO.includes(key);
