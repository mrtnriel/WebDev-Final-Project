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
    ? "http://localhost:5000/api/v1"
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

  async function register({ full_name, email, password, role = "client", studio_name }) {
    const payload = { full_name, email, password, role };
    if (studio_name) payload.studio_name = studio_name;
    const res = await request("/auth/register", "POST", payload);
    setSession(res.data.token, res.data.user);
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

  /* ------------------------------------------------------------------------
     Asset URL Helper (Resolves relative DB paths like 'assets/foo.png')
     ------------------------------------------------------------------------ */
  function resolveAssetUrl(url, basePath = "") {
    if (!url) return "";
    if (/^(https?:\/\/|data:|blob:|\/)/i.test(url)) return url;
    if (url.startsWith("../")) return url;
    return `${basePath}${url}`;
  }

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
    resolveAssetUrl,
  };
})();
