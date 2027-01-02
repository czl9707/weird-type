export function bindDragCards(scope: ParentNode = document): void {
    for (const el of scope.querySelectorAll<HTMLElement>(".Draggable")) {
        el.addEventListener("pointerdown", (e) => {
            if ((e.target as HTMLElement).closest("input")) return;
            const host = el.parentElement as HTMLElement;
            const elRect = el.getBoundingClientRect();
            const dx = e.clientX - elRect.left, dy = e.clientY - elRect.top;
            el.setPointerCapture(e.pointerId);
            el.classList.add("Dragging");
            const move = (ev: PointerEvent) => {
                const hostRect = host.getBoundingClientRect();
                const x = Math.max(0, Math.min(ev.clientX - hostRect.left - dx, hostRect.width - elRect.width));
                const y = Math.max(0, Math.min(ev.clientY - hostRect.top - dy, hostRect.height - elRect.height));
                el.style.right = "auto";
                el.style.bottom = "auto";
                el.style.left = x + "px";
                el.style.top = y + "px";
            };
            const up = () => {
                el.classList.remove("Dragging");
                el.removeEventListener("pointermove", move);
                el.removeEventListener("pointerup", up);
            };
            el.addEventListener("pointermove", move);
            el.addEventListener("pointerup", up);
        });
    }
}

bindDragCards();
