import { useState } from "react";

export default function ActionButton({ children, variant = "secondary", onClick, onError, disabled = false }) {
    const [pending, setPending] = useState(false);

    async function handleClick() {
        setPending(true);
        try {
            await onClick();
        } catch (failure) {
            onError(failure);
        } finally {
            setPending(false);
        }
    }

    return (
        <button type="button" className={`button ${variant}`} disabled={pending || disabled} onClick={handleClick}>
            {children}
        </button>
    );
}
