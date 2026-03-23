import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Activity, Menu, CreditCard } from 'lucide-react';
import { useApp } from '../../../context/AppContext';

const BottomNav = () => {
    const { activePanel, setActivePanel, t } = useApp();
    const [isLandscape, setIsLandscape] = useState(window.innerHeight < window.innerWidth);

    useEffect(() => {
        const handle = () => setIsLandscape(window.innerHeight < window.innerWidth);
        window.addEventListener('orientationchange', handle);
        window.addEventListener('resize', handle);
        return () => { window.removeEventListener('orientationchange', handle); window.removeEventListener('resize', handle); };
    }, []);

    const isTablet = window.innerWidth >= 768;
    const isDesktopSide = isLandscape && isTablet;

    const navItems = [
        { id: 'dashboard', labelKey: 'home', icon: LayoutDashboard },
        { id: 'monitor', labelKey: 'monitor_label', icon: Activity },
        { id: 'billing', labelKey: 'billing', icon: CreditCard },
        { id: 'menu', labelKey: 'menu', icon: Menu },
    ];

    if (isDesktopSide) {
        return (
            <div className="fixed left-0 bottom-0 w-64 bg-white/80 backdrop-blur-2xl border-r border-t border-amber-100/80 z-50 px-4 py-5">
                <div className="flex flex-col gap-1">
                    {navItems.map(item => {
                        const Icon = item.icon;
                        const isActive = activePanel === item.id;
                        return (
                            <button
                                key={item.id}
                                onClick={() => setActivePanel(item.id)}
                                className={`relative flex items-center gap-3 w-full px-4 py-3 rounded-2xl transition-all duration-300 group ${
                                    isActive
                                        ? 'bg-gradient-to-r from-amber-50 to-yellow-50/60 text-amber-700'
                                        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-50'
                                }`}
                            >
                                {isActive && (
                                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full bg-gradient-to-b from-amber-400 to-yellow-600" />
                                )}
                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-300 ${
                                    isActive ? 'bg-gradient-to-br from-amber-400 to-yellow-600 shadow-md shadow-amber-300/40' : 'bg-transparent group-hover:bg-slate-100'
                                }`}>
                                    <Icon size={16} className={isActive ? 'text-white' : ''} strokeWidth={isActive ? 2.5 : 2} />
                                </div>
                                <span className={`text-[13px] font-bold tracking-wide ${isActive ? 'text-amber-700' : ''}`}>
                                    {t(item.labelKey)}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    }

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50">
            {/* Frosted pill nav */}
            <div className="mx-3 mb-3 bg-white/90 backdrop-blur-2xl border border-amber-100/80 rounded-3xl px-2 py-2 flex items-center justify-around"
                style={{boxShadow: '0 8px 40px -8px rgba(180,130,0,0.15), 0 2px 12px -4px rgba(0,0,0,0.06)'}}>
                {navItems.map(item => {
                    const Icon = item.icon;
                    const isActive = activePanel === item.id;
                    return (
                        <button
                            key={item.id}
                            onClick={() => setActivePanel(item.id)}
                            className={`relative flex flex-col items-center justify-center transition-all duration-300 active:scale-90 ${
                                isActive ? 'text-amber-700' : 'text-slate-400'
                            }`}
                            style={{minWidth: 64, paddingTop: 6, paddingBottom: 6}}
                        >
                            {/* Icon container */}
                            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-0.5 transition-all duration-300 ${
                                isActive
                                    ? 'bg-gradient-to-br from-amber-400 to-yellow-600 shadow-lg shadow-amber-400/35 scale-105'
                                    : 'hover:bg-slate-100'
                            }`}>
                                <Icon size={20} className={isActive ? 'text-white' : ''} strokeWidth={isActive ? 2.5 : 2} />
                            </div>
                            <span className={`text-[9px] font-bold tracking-widest uppercase transition-all duration-300 ${
                                isActive ? 'opacity-100' : 'opacity-50'
                            }`}>
                                {t(item.labelKey)}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
export default BottomNav;
