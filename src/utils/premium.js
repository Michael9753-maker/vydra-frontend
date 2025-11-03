export function isPremiumUser() {
  try {
    const flag = localStorage.getItem("isPremium");
    if (!flag) return false;
    const expiresAt = localStorage.getItem("premiumExpiresAt");
    if (expiresAt) {
      const t = new Date(expiresAt).getTime();
      if (!isNaN(t) && t < Date.now()) {
        // expired
        localStorage.removeItem("isPremium");
        localStorage.removeItem("premiumExpiresAt");
        return false;
      }
    }
    return true;
  } catch (e) {
    console.warn("isPremiumUser check failed", e);
    return false;
  }
}

export function clearPremium() {
  localStorage.removeItem("isPremium");
  localStorage.removeItem("premiumExpiresAt");
}
