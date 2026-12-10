export function getCSRFToken() {
    const value = document.cookie.split("; ")
    .find(row => row.startsWith("csrftoken="))
    ?.split("=")[1];

    return value || ""
}