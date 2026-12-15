// ReaderWebOS - epubunum's reader for LG TVs (webOS).

/** The major version: changed only when the owner says (1 since zip 48: LG's Seller Lounge refuses a
    file version below 1.0.0 - 2026-12-14 22:59). */
var VERSION_MAJOR = 1;
/** The minor version: changed only when the owner says. */
var VERSION_MINOR = 0;
/** The number of the zip that last changed the code (CLAUDE.md's "Last
    number used"; appinfo.json's "version" says the same). */
var VERSION_BUILD = 54;

/** The version as the log's first line shows it: "1.0.N". */
var VERSION_TEXT = VERSION_MAJOR + '.' + VERSION_MINOR + '.' + VERSION_BUILD;
