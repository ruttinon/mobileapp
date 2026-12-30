// Only decorate the current mobile panel. Never click through login or touch controls.
import { useLayoutEffect } from 'react';
import './wow.css';

export function useWow(root, panel) {
    useLayoutEffect(() => {
        const host = root.current;
        if (!host || panel === 'powerstudio') return;
        const tag = () => {
            host.querySelectorAll('button.w-full.bg-white.rounded-2xl.border-slate-100')
                .forEach(row => row.classList.add('wRow'));
            host.querySelectorAll('.bg-white.rounded-2xl.shadow-sm:not(button)')
                .forEach(card => card.classList.add('referenceCard'));
        };
        tag();
        let frame;
        const observer = new MutationObserver(records => {
            if (!records.some(r => [...r.addedNodes].some(n => n.nodeType === 1))) return;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(tag);
        });
        observer.observe(host, { childList: true, subtree: true });
        return () => { observer.disconnect(); cancelAnimationFrame(frame); };
    }, [root, panel]);
}
