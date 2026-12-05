import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faCrown, faLayerGroup, faBolt } from '@fortawesome/free-solid-svg-icons';
import { getAllTiers, getCurrencySymbol, getTierById, getTierUsage } from '../../services/tierService';

export default function PricingTiersTab({
    activeTierId = 'freemium',
    onSelectTier,
    noteCount = 0,
    folderCount = 0
}) {
    const [billingCycle, setBillingCycle] = useState('monthly');
    const tiers = getAllTiers();
    const symbol = getCurrencySymbol();
    const currentTier = getTierById(activeTierId);
    const usage = getTierUsage(currentTier, { noteCount, folderCount });

    const accentBorder = {
        slate: 'border-slate-300 dark:border-slate-700',
        sky: 'border-sky-400/60 dark:border-sky-500/40',
        indigo: 'border-indigo-500 ring-1 ring-indigo-500/30',
        amber: 'border-amber-500/70 dark:border-amber-400/50'
    };

    return (
        <div className="flex-1 flex flex-col overflow-y-auto text-xs select-none p-4 space-y-4 scrollbar-none bg-slate-50/30 dark:bg-slate-950/20">
            {/* Active Plan Summary & Billing Cycle Toggle */}
            <div className="bg-white dark:bg-slate-900/40 rounded-xl border border-black/5 dark:border-white/5 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                <div>
                    <div className="flex items-center gap-2">
                        <FontAwesomeIcon icon={faCrown} className="text-amber-500" />
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                            Plans &amp; Pricing Tiers
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[9px] font-extrabold uppercase">
                            Active: {currentTier.name}
                        </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        Usage: <strong>{usage.folderCount}</strong>
                        {usage.maxFolders > 0 ? ` / ${usage.maxFolders}` : ' / ∞'} notebooks ·{' '}
                        <strong>{usage.noteCount}</strong>
                        {usage.maxNotes > 0 ? ` / ${usage.maxNotes}` : ' / ∞'} notes
                    </p>
                </div>

                <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-black/5 dark:border-white/10">
                    <button
                        onClick={() => setBillingCycle('monthly')}
                        className={`px-3 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                            billingCycle === 'monthly'
                                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-white shadow-xs'
                                : 'text-slate-500 dark:text-slate-400'
                        }`}
                    >
                        Monthly
                    </button>
                    <button
                        onClick={() => setBillingCycle('annual')}
                        className={`px-3 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1 ${
                            billingCycle === 'annual'
                                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-white shadow-xs'
                                : 'text-slate-500 dark:text-slate-400'
                        }`}
                    >
                        Annual <span className="text-[8px] text-emerald-500 font-extrabold">SAVE ~17%</span>
                    </button>
                </div>
            </div>

            {/* 4-Tier Grid: Freemium, Basic, Pro, Max */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {tiers.map(tier => {
                    const isActive = tier.id === currentTier.id;
                    const price = billingCycle === 'annual' ? tier.annualPrice : tier.monthlyPrice;
                    const suffix = price === 0 ? 'forever' : billingCycle === 'annual' ? '/year' : '/month';

                    return (
                        <div
                            key={tier.id}
                            className={`bg-white dark:bg-slate-900/50 rounded-2xl border p-4 flex flex-col justify-between shadow-sm transition-all ${
                                isActive ? 'border-indigo-500 ring-2 ring-indigo-500/25' : (accentBorder[tier.accent] || 'border-black/10 dark:border-white/10')
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">{tier.name}</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[8px] font-extrabold uppercase tracking-wider ${
                                        isActive
                                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                            : tier.highlighted
                                                ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                    }`}>
                                        {isActive ? 'Current Plan' : tier.badge}
                                    </span>
                                </div>

                                <div className="mt-3 flex items-baseline gap-1">
                                    <span className="text-2xl font-black text-slate-900 dark:text-white">
                                        {symbol}{price}
                                    </span>
                                    <span className="text-[10px] font-semibold text-slate-400">{suffix}</span>
                                </div>

                                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 min-h-[28px]">
                                    {tier.tagline}
                                </p>

                                <div className="border-t border-black/5 dark:border-white/5 my-3" />

                                <ul className="space-y-2">
                                    {tier.features.map((feat, idx) => (
                                        <li key={idx} className="flex items-start gap-2 text-[10px] text-slate-600 dark:text-slate-300">
                                            <FontAwesomeIcon icon={faCheck} className="text-emerald-500 mt-0.5 flex-shrink-0 text-[9px]" />
                                            <span>{feat}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <button
                                onClick={() => onSelectTier && onSelectTier(tier.id)}
                                disabled={isActive}
                                className={`mt-4 w-full py-2 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                    isActive
                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-default'
                                        : 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-sm'
                                }`}
                            >
                                <FontAwesomeIcon icon={isActive ? faLayerGroup : faBolt} className="text-[9px]" />
                                {isActive ? 'Active Tier' : `Switch to ${tier.name}`}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
