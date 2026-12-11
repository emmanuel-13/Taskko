// import axios, { type InternalAxiosRequestConfig } from "axios";

// const API_URL = import.meta.env.VITE_ENV_API;

// const api = axios.create({
//     baseURL: API_URL,
// });

// interface TokenRefreshResponse {
//     access: string;
//     refresh?: string;
// }

// type RetriableRequestConfig = InternalAxiosRequestConfig & {
//     _retry?: boolean;
// };

// let refreshingToken: string | null = null;
// let refreshPromise: Promise<TokenRefreshResponse> | null = null;

// export function refreshAccessToken(refreshToken: string): Promise<TokenRefreshResponse> {
//     if (!refreshPromise || refreshingToken !== refreshToken) {
//         refreshingToken = refreshToken;
//         refreshPromise = axios
//             .post<TokenRefreshResponse>(
//                 api.getUri({ url: "/rest-auth/token/refresh/" }),
//                 { refresh: refreshToken },
//             )
//             .then(({ data }) => {
//                 if (typeof data.access !== "string" || !data.access) {
//                     throw new Error("The token refresh response did not include an access token.");
//                 }
//                 return data;
//             })
//             .finally(() => {
//                 refreshingToken = null;
//                 refreshPromise = null;
//             });
//     }

//     return refreshPromise;
// }

// function isAccessTokenExpiring(token: string): boolean {
//     try {
//         const payload = JSON.parse(
//             atob(
//                 token.split(".")[1]
//                     .replace(/-/g, "+")
//                     .replace(/_/g, "/")
//             )
//         );

//         // Refresh 60 seconds before expiration.
//         return !payload.exp || payload.exp * 1000 <= Date.now() + 60000;
//     } catch {
//         return true;
//     }
// }

// export async function ensureFreshAccessToken(): Promise<string> {
//     const accessToken = localStorage.getItem("access_token");
//     const refreshToken = localStorage.getItem("refresh_token");

//     if (!refreshToken) {
//         throw new Error("No refresh token available.");
//     }

//     if (accessToken && !isAccessTokenExpiring(accessToken)) {
//         return accessToken;
//     }

//     const tokens = await refreshAccessToken(refreshToken);

//     const nextRefreshToken = tokens.refresh ?? refreshToken;

//     localStorage.setItem("access_token", tokens.access);
//     localStorage.setItem("refresh_token", nextRefreshToken);

//     window.dispatchEvent(
//         new CustomEvent("daymark:token-refreshed", {
//             detail: {
//                 access: tokens.access,
//                 refresh: nextRefreshToken,
//             },
//         })
//     );

//     return tokens.access;
// }

// function expireSession() {
//     localStorage.removeItem("access_token");
//     localStorage.removeItem("refresh_token");
//     localStorage.removeItem("user");
//     window.dispatchEvent(new Event("daymark:auth-expired"));
//     if (window.location.pathname !== "/login") {
//         window.location.assign("/login");
//     }
// }

// api.interceptors.request.use((config) => {
//     const token = localStorage.getItem("access_token");
//     if (token) {
//         config.headers.Authorization = `Bearer ${token}`;
//     }
//     return config;
// });

// api.interceptors.response.use(
//     (response) => response,
//     async (error: unknown) => {
//         if (!axios.isAxiosError(error)) return Promise.reject(error);

//         const originalRequest = error.config as RetriableRequestConfig | undefined;
//         const requestUrl = originalRequest?.url ?? "";
//         if (
//             error.response?.status !== 401 ||
//             !originalRequest ||
//             originalRequest._retry ||
//             requestUrl.includes("/rest-auth/login/") ||
//             requestUrl.includes("/rest-auth/token/refresh/")
//         ) {
//             return Promise.reject(error);
//         }

//         const refreshToken = localStorage.getItem("refresh_token");
//         if (!refreshToken) {
//             expireSession();
//             return Promise.reject(error);
//         }

//         originalRequest._retry = true;
//         try {
//             const existingAccessToken = localStorage.getItem("access_token");
//             const requestAuthorization = originalRequest.headers.get("Authorization");
//             if (
//                 existingAccessToken &&
//                 requestAuthorization !== `Bearer ${existingAccessToken}`
//             ) {
//                 originalRequest.headers.set("Authorization", `Bearer ${existingAccessToken}`);
//                 return api(originalRequest);
//             }

//             const tokens = await refreshAccessToken(refreshToken);
//             const nextRefreshToken = tokens.refresh ?? refreshToken;
//             localStorage.setItem("access_token", tokens.access);
//             localStorage.setItem("refresh_token", nextRefreshToken);
//             window.dispatchEvent(new CustomEvent("daymark:token-refreshed", {
//                 detail: { access: tokens.access, refresh: nextRefreshToken },
//             }));

//             originalRequest.headers.set("Authorization", `Bearer ${tokens.access}`);
//             return api(originalRequest);
//         } catch (refreshError) {
//             if (
//                 !axios.isAxiosError(refreshError) ||
//                 [400, 401, 403].includes(refreshError.response?.status ?? 0)
//             ) {
//                 expireSession();
//             }
//             return Promise.reject(refreshError);
//         }
//     },
// );

// export default api;



import axios, { type InternalAxiosRequestConfig } from "axios";

const API_URL = import.meta.env.VITE_ENV_API;

const api = axios.create({
    baseURL: API_URL,
});

interface TokenRefreshResponse {
    access: string;
    refresh?: string;
    access_expiration?: string;
}

type RetriableRequestConfig = InternalAxiosRequestConfig & {
    _retry?: boolean;
};

let refreshingToken: string | null = null;
let refreshPromise: Promise<TokenRefreshResponse> | null = null;

function isAccessTokenExpiring(token: string): boolean {
    try {
        const parts = token.split(".");
        if (parts.length !== 3) return true;

        const base64 = parts[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        const payload = JSON.parse(
            atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))
        );

        if (typeof payload.exp !== "number") return true;

        return payload.exp * 1000 <= Date.now() + 60000;
    } catch {
        return true;
    }
}

export function refreshAccessToken(
    refreshToken: string
): Promise<TokenRefreshResponse> {
    if (!refreshPromise || refreshingToken !== refreshToken) {
        refreshingToken = refreshToken;

        refreshPromise = axios
            .post<TokenRefreshResponse>(
                api.getUri({ url: "/rest-auth/token/refresh/" }),
                { refresh: refreshToken }
            )
            .then(({ data }) => {
                if (
                    typeof data.access !== "string" ||
                    !data.access
                ) {
                    throw new Error(
                        "The token refresh response did not include an access token."
                    );
                }

                return data;
            })
            .finally(() => {
                refreshingToken = null;
                refreshPromise = null;
            });
    }

    return refreshPromise;
}

function expireSession(): void {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");

    window.dispatchEvent(new Event("daymark:auth-expired"));

    if (window.location.pathname !== "/login") {
        window.location.assign("/login");
    }
}

function saveTokens(
    tokens: TokenRefreshResponse,
    oldRefreshToken: string
): string {
    const nextRefreshToken = tokens.refresh ?? oldRefreshToken;

    localStorage.setItem("access_token", tokens.access);
    localStorage.setItem("refresh_token", nextRefreshToken);

    window.dispatchEvent(
        new CustomEvent("daymark:token-refreshed", {
            detail: {
                access: tokens.access,
                refresh: nextRefreshToken,
            },
        })
    );

    return tokens.access;
}

function isInvalidTokenResponse(error: unknown): boolean {
    if (!axios.isAxiosError(error)) return false;

    const data = error.response?.data;
    if (!data || typeof data !== "object") return false;

    return "code" in data && data.code === "token_not_valid";
}

export async function ensureFreshAccessToken(): Promise<string> {
    const accessToken = localStorage.getItem("access_token");
    const refreshToken = localStorage.getItem("refresh_token");

    if (!accessToken) {
        throw new Error("No access token available.");
    }

    if (!isAccessTokenExpiring(accessToken)) {
        return accessToken;
    }

    if (!refreshToken) {
        expireSession();
        throw new Error("No refresh token available.");
    }

    try {
        const tokens = await refreshAccessToken(refreshToken);
        return saveTokens(tokens, refreshToken);
    } catch (error) {
        expireSession();
        throw error;
    }
}

api.interceptors.request.use(async (config) => {
    const requestUrl = config.url ?? "";

    if (
        requestUrl.includes("/rest-auth/login/") ||
        requestUrl.includes("/rest-auth/token/refresh/")
    ) {
        return config;
    }

    const accessToken = localStorage.getItem("access_token");
    const refreshToken = localStorage.getItem("refresh_token");

    if (!accessToken) {
        return config;
    }

    if (refreshToken && isAccessTokenExpiring(accessToken)) {
        const freshToken = await ensureFreshAccessToken();
        config.headers.Authorization = `Bearer ${freshToken}`;
    } else {
        config.headers.Authorization = `Bearer ${accessToken}`;
    }

    return config;
});

api.interceptors.response.use(
    (response) => response,

    async (error: unknown) => {
        if (!axios.isAxiosError(error)) {
            return Promise.reject(error);
        }

        const originalRequest =
            error.config as RetriableRequestConfig | undefined;

        const requestUrl = originalRequest?.url ?? "";
        const invalidToken =
            error.response?.status === 403 && isInvalidTokenResponse(error);

        if (
            (error.response?.status !== 401 && !invalidToken) ||
            !originalRequest ||
            originalRequest._retry ||
            requestUrl.includes("/rest-auth/login/") ||
            requestUrl.includes("/rest-auth/token/refresh/")
        ) {
            return Promise.reject(error);
        }

        const refreshToken = localStorage.getItem("refresh_token");

        if (!refreshToken) {
            expireSession();
            return Promise.reject(error);
        }

        originalRequest._retry = true;

        try {
            const currentAccessToken =
                localStorage.getItem("access_token");

            const requestAuthorization =
                originalRequest.headers.get("Authorization");

            if (
                currentAccessToken &&
                requestAuthorization !== `Bearer ${currentAccessToken}` &&
                !isAccessTokenExpiring(currentAccessToken)
            ) {
                originalRequest.headers.set(
                    "Authorization",
                    `Bearer ${currentAccessToken}`
                );

                return api(originalRequest);
            }

            const tokens = await refreshAccessToken(refreshToken);
            const freshToken = saveTokens(tokens, refreshToken);

            originalRequest.headers.set(
                "Authorization",
                `Bearer ${freshToken}`
            );

            return api(originalRequest);
        } catch (refreshError) {
            if (
                !axios.isAxiosError(refreshError) ||
                [400, 401, 403].includes(
                    refreshError.response?.status ?? 0
                )
            ) {
                expireSession();
            }

            return Promise.reject(refreshError);
        }
    }
);

export default api;
