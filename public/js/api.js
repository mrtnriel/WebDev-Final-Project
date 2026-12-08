/* ==========================================================================
   Flicksy — Centralized Backend API Client & JWT Session Manager
   ========================================================================== */

(function () {
  "use strict";

  const isLocalHost =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.protocol === "file:";
  const DEFAULT_BASE_URL = isLocalHost
    ? "http://127.0.0.1:5000/api/v1"
    : "/api/v1";
  const TOKEN_KEY = "flicksy_token";
  const USER_KEY = "flicksy_user";
  const LEGACY_AUTH_KEY = "flicksy_auth_user";

  function getBaseUrl() {
    if (window.FLICKSY_API_BASE) return window.FLICKSY_API_BASE;
    try {
      const stored = localStorage.getItem("flicksy_api_base");
      if (stored) return stored;
    } catch {
      // Ignore storage access errors
    }
    return DEFAULT_BASE_URL;
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || null;
    } catch {
      return null;
    }
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function isAuthenticated() {
    return Boolean(getToken());
  }

  function notifyAuthChanged(user) {
    window.dispatchEvent(
      new CustomEvent("flicksy:auth-changed", {
        detail: { user: user || null, isAuthenticated: Boolean(getToken()) },
      })
    );
  }

  function setSession(token, user) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      localStorage.removeItem(LEGACY_AUTH_KEY);
    } catch {
      // Ignore storage quota errors
    }
    notifyAuthChanged(user);
  }

  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(LEGACY_AUTH_KEY);
    } catch {
      // Ignore storage errors
    }
    notifyAuthChanged(null);
  }

  /**
   * Core fetch wrapper for the Flicksy Flask API.
   * Parses uniform { status, message, data } responses and throws Error on non-2xx.
   */
  async function request(endpoint, methodOrOptions = "GET", body = null, isFormData = false) {
    let method = "GET";
    let payload = body;
    let formData = isFormData;
    let skipAuth = false;

    if (typeof methodOrOptions === "object" && methodOrOptions !== null) {
      method = methodOrOptions.method || "GET";
      payload = methodOrOptions.body ?? null;
      formData = Boolean(methodOrOptions.isFormData);
      skipAuth = Boolean(methodOrOptions.skipAuth);
    } else if (typeof methodOrOptions === "string") {
      method = methodOrOptions;
    }

    const headers = {};
    if (!formData && payload !== null && payload !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const token = getToken();
    if (token && !skipAuth) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const fetchOptions = { method, headers };
    if (payload !== null && payload !== undefined) {
      fetchOptions.body = formData ? payload : JSON.stringify(payload);
    }

    const url = endpoint.startsWith("http") ? endpoint : `${getBaseUrl()}${endpoint}`;

    let response;
    try {
      response = await fetch(url, fetchOptions);
    } catch (networkErr) {
      const err = new Error(
        isLocalHost
          ? "Unable to reach the Flicksy server. Make sure the backend is running on http://localhost:5000."
          : "Unable to reach the Flicksy server. Please check your connection and try again."
      );
      err.isNetworkError = true;
      err.cause = networkErr;
      throw err;
    }

    let result = null;
    try {
      result = await response.json();
    } catch {
      result = { status: "error", message: `Server returned status ${response.status}.` };
    }

    if (!response.ok) {
      const err = new Error(result?.message || `Request failed with status ${response.status}.`);
      err.status = response.status;
      err.data = result;
      throw err;
    }

    return result;
  }

  /* ------------------------------------------------------------------------
     Auth Convenience Methods
     ------------------------------------------------------------------------ */
  async function login(email, password) {
    const res = await request("/auth/login", "POST", { email, password });
    setSession(res.data.token, res.data.user);
    return res.data;
  }

  async function register({ full_name, email, password, role = "client", studio_name, location }) {
    const payload = { full_name, email, password, role };
    if (studio_name) payload.studio_name = studio_name;
    if (location) payload.location = location;
    const res = await request("/auth/register", "POST", payload);
    return res.data;
  }

  async function fetchMe() {
    if (!getToken()) return null;
    try {
      const res = await request("/auth/me", "GET");
      const user = res.data?.user || null;
      if (user) {
        setSession(getToken(), user);
      }
      return user;
    } catch (err) {
      if (err.status === 401 || err.status === 403 || err.status === 404) {
        clearSession();
      }
      return null;
    }
  }

  async function switchDemo(persona = "client") {
    const res = await request("/auth/switch-demo", "POST", { persona });
    setSession(res.data.token, res.data.user);
    return res.data;
  }

  async function logout() {
    if (getToken()) {
      try {
        await request("/auth/logout", "POST");
      } catch {
        // JWT is stateless; proceed to clear local session even if request fails
      }
    }
    clearSession();
  }

  async function forgotPassword(email) {
    return request("/auth/forgot-password", "POST", { email });
  }

  async function resetPassword(token, new_password) {
    return request("/auth/reset-password", "POST", { token, new_password });
  }

  /* ------------------------------------------------------------------------
     Asset URL Helper (Resolves relative DB paths like 'assets/foo.png')
     ------------------------------------------------------------------------ */
  function resolveAssetUrl(url, basePath = "") {
    if (!url) return "";
    if (/^(https?:\/\/|data:|blob:|\/)/i.test(url)) return url;
    if (url.startsWith("../")) return url;
    return `${basePath}${url}`;
  }

  /* ------------------------------------------------------------------------
     Uniform Shimmer Skeleton Builders (Shared across all pages)
     ------------------------------------------------------------------------ */
  function escapeSr(text) {
    return String(text || "Loading...")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function skeletonCards(count = 6, opts = {}) {
    const { compact = false, slide = false, label = "" } = opts;
    const cardCls = [
      "flicksy-skeleton--card",
      compact ? "flicksy-skeleton--card-compact" : "",
      slide ? "flicksy-skeleton--card-slide" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const mediaCls = compact ? "flicksy-skeleton flicksy-skeleton--media-sm" : "flicksy-skeleton flicksy-skeleton--media";
    const sr = label ? `<span class="flicksy-skeleton-sr" role="status">${escapeSr(label)}</span>` : "";
    return (
      sr +
      Array.from({ length: count })
        .map(
          () => `
        <div class="${cardCls}" aria-hidden="true">
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:45%;"></div>
          <div class="${mediaCls}"></div>
          <div class="flicksy-skeleton flicksy-skeleton--title"></div>
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:40%;"></div>
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:85%;"></div>
        </div>`
        )
        .join("")
    );
  }

  function skeletonRows(count = 3, opts = {}) {
    const { withThumb = false, withAction = true, wrap = true, label = "" } = opts;
    const sr = label ? `<span class="flicksy-skeleton-sr" role="status">${escapeSr(label)}</span>` : "";
    const items = Array.from({ length: count })
      .map(
        () => `
      <div class="flicksy-skeleton--row-card" aria-hidden="true">
        ${withThumb ? `<div class="flicksy-skeleton flicksy-skeleton--thumb"></div>` : ""}
        <div class="flicksy-skeleton--row-body">
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:32%;"></div>
          <div class="flicksy-skeleton flicksy-skeleton--title" style="width:62%;"></div>
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:84%;"></div>
        </div>
        ${withAction ? `<div class="flicksy-skeleton flicksy-skeleton--pill"></div>` : ""}
      </div>`
      )
      .join("");
    return wrap ? `<div class="flicksy-skeleton--stack">${sr}${items}</div>` : `${sr}${items}`;
  }

  function skeletonThreads(count = 4, label = "Loading conversations...") {
    const sr = `<span class="flicksy-skeleton-sr" role="status">${escapeSr(label)}</span>`;
    const items = Array.from({ length: count })
      .map(
        () => `
      <div class="flicksy-skeleton--thread" aria-hidden="true">
        <div class="flicksy-skeleton flicksy-skeleton--circle"></div>
        <div class="flicksy-skeleton--row-body">
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:55%;"></div>
          <div class="flicksy-skeleton flicksy-skeleton--text" style="width:85%;"></div>
        </div>
      </div>`
      )
      .join("");
    return `<div class="flicksy-skeleton--stack">${sr}${items}</div>`;
  }

  function skeletonChat(label = "Loading messages...") {
    const sr = `<span class="flicksy-skeleton-sr" role="status">${escapeSr(label)}</span>`;
    return `
      <div class="flicksy-skeleton--chat">
        ${sr}
        <div class="flicksy-skeleton flicksy-skeleton--bubble" style="width:58%;" aria-hidden="true"></div>
        <div class="flicksy-skeleton flicksy-skeleton--bubble flicksy-skeleton--bubble-out" style="width:48%;" aria-hidden="true"></div>
        <div class="flicksy-skeleton flicksy-skeleton--bubble" style="width:66%;" aria-hidden="true"></div>
        <div class="flicksy-skeleton flicksy-skeleton--bubble flicksy-skeleton--bubble-out" style="width:42%;" aria-hidden="true"></div>
      </div>`;
  }

  function skeletonTableRows(cols = 4, rows = 4) {
    const widths = ["78%", "62%", "52%", "68%", "45%", "70%", "58%"];
    return Array.from({ length: rows })
      .map(
        () => `
      <tr aria-hidden="true">
        ${Array.from({ length: cols })
          .map(
            (_, idx) =>
              `<td><span class="flicksy-skeleton flicksy-skeleton--table-cell" style="width:${widths[idx % widths.length]};"></span></td>`
          )
          .join("")}
      </tr>`
      )
      .join("");
  }

  window.FlicksySkeleton = {
    cards: skeletonCards,
    rows: skeletonRows,
    threads: skeletonThreads,
    chat: skeletonChat,
    tableRows: skeletonTableRows,
  };

  window.FlicksyAPI = {
    BASE_URL: getBaseUrl(),
    TOKEN_KEY,
    USER_KEY,
    getBaseUrl,
    getToken,
    getUser,
    isAuthenticated,
    setSession,
    clearSession,
    request,
    get: (endpoint) => request(endpoint, "GET"),
    post: (endpoint, body, isFormData = false) => request(endpoint, "POST", body, isFormData),
    put: (endpoint, body, isFormData = false) => request(endpoint, "PUT", body, isFormData),
    patch: (endpoint, body, isFormData = false) => request(endpoint, "PATCH", body, isFormData),
    delete: (endpoint, body = null) => request(endpoint, "DELETE", body),
    login,
    register,
    fetchMe,
    switchDemo,
    logout,
    forgotPassword,
    resetPassword,
    resolveAssetUrl,
  };
})();
