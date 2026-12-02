const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ContactDecision =
    | { action: "ignore" }
    | { action: "reject" }
    | { action: "store"; name: string; email: string; message: string };

/**
 * Accepts a normal note, drops honeypot spam, and rejects incomplete messages.
 */
export function reviewContact(input: {
    name?: unknown;
    email?: unknown;
    message?: unknown;
    company?: unknown;
}): ContactDecision {
    if (typeof input.company === "string" && input.company.trim()) {
        return { action: "ignore" };
    }

    const name = typeof input.name === "string" ? input.name.trim() : "";
    const email = typeof input.email === "string" ? input.email.trim() : "";
    const message = typeof input.message === "string" ? input.message.trim() : "";

    if (
        name.length < 1 ||
        name.length > 80 ||
        email.length > 120 ||
        !emailPattern.test(email) ||
        message.length < 1 ||
        message.length > 2000 ||
        name.includes("\n") ||
        email.includes("\n")
    ) {
        return { action: "reject" };
    }

    return { action: "store", name, email, message };
}
