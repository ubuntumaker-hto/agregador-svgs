const ADS_DENIED = {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
};

export function initAnalytics({
    measurementId, productionUrl, pageTitle, environment, preferenceKey, cookiePrefix,
    notice, preferences, accept, refuse,
}) {
    const pagePath = window.location.pathname;
    const canonicalPath = productionUrl.pathname;
    const eligible = environment === "production"
        && window.location.origin === productionUrl.origin
        && (pagePath === canonicalPath || pagePath === `${canonicalPath}index.html`)
        && !window.location.search;
    const storageKey = eligible ? preferenceKey : `${preferenceKey}-test`;
    const disabledKey = `ga-disable-${measurementId}`;
    let tag;
    let active = false;
    let preference;

    try {
        preference = localStorage.getItem(storageKey);
    } catch {
        // A escolha continua disponível na página se o armazenamento estiver bloqueado.
    }

    function consent(analyticsStorage) {
        return { ...ADS_DENIED, analytics_storage: analyticsStorage };
    }

    function gtag() {
        window.dataLayer.push(arguments);
    }

    function start() {
        if (!eligible || active) return;

        window[disabledKey] = false;
        if (!tag) {
            window.dataLayer ??= [];
            gtag("consent", "default", consent("denied"));
        }
        gtag("consent", "update", consent("granted"));
        if (!tag) {
            gtag("js", new Date());
            gtag("config", measurementId, {
                allow_google_signals: false,
                allow_ad_personalization_signals: false,
                send_page_view: false,
                cookie_prefix: cookiePrefix,
                cookie_domain: "none",
                page_location: productionUrl.href,
                page_referrer: "",
                page_title: pageTitle,
            });
            tag = document.createElement("script");
            tag.async = true;
            tag.referrerPolicy = "no-referrer";
            tag.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
            document.head.append(tag);
        }
        gtag("event", "page_view", { send_to: measurementId });
        active = true;
    }

    function stop() {
        if (!eligible) return;

        window[disabledKey] = true;
        if (active) gtag("consent", "update", consent("denied"));
        active = false;
        for (const cookie of document.cookie.split(";")) {
            const name = cookie.trim().split("=")[0];
            if (name === `${cookiePrefix}_ga` || name.startsWith(`${cookiePrefix}_ga_`)) {
                document.cookie = `${name}=; Max-Age=0; Path=/; Secure; SameSite=Lax`;
            }
        }
    }

    function applyPreference(value) {
        const wasFocused = notice.contains(document.activeElement);
        notice.hidden = value === "accepted" || value === "refused";
        preferences.setAttribute("aria-expanded", String(!notice.hidden));
        if (value === "accepted") start();
        else stop();
        if (notice.hidden && wasFocused) preferences.focus();
    }

    function savePreference(value) {
        try {
            localStorage.setItem(storageKey, value);
        } catch {
            // A decisão ainda vale enquanto esta página estiver aberta.
        }
        applyPreference(value);
    }

    preferences.addEventListener("click", () => {
        notice.hidden = false;
        preferences.setAttribute("aria-expanded", "true");
        accept.focus();
    });
    accept.addEventListener("click", () => savePreference("accepted"));
    refuse.addEventListener("click", () => savePreference("refused"));
    window.addEventListener("storage", (event) => {
        if (event.storageArea === localStorage &&
            (event.key === storageKey || event.key === null)) {
            applyPreference(event.newValue);
        }
    });

    preferences.hidden = false;
    applyPreference(preference);
}
