import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faFilePen,
    faPlus,
    faFolder,
    faCircleQuestion,
    faHeartPulse,
    faCrown,
    faCode,
    faListCheck,
    faDatabase,
    faFileCode,
    faClockRotateLeft,
    faFolderOpen
} from '@fortawesome/free-solid-svg-icons';
import appConfig from '../../../app.config.json';
import { getTierById } from '../services/tierService';

const QUICK_TEMPLATES = [
    { label: 'Markdown Note', ext: 'md', icon: faFilePen, content: '# New Document\n\nStart writing notes in Markdown...\n' },
    { label: 'Task Checklist', ext: 'todo', icon: faListCheck, content: '' },
    { label: 'SQL Script', ext: 'sql', icon: faDatabase, content: 'SELECT note_uuid, note_title, updated_at\nFROM sticky_notes\nORDER BY updated_at DESC;\n' },
    { label: 'JSON Config', ext: 'json', icon: faFileCode, content: '{\n  "name": "workspace-config",\n  "version": "1.0.0"\n}\n' }
];

export default function WelcomePage({
    allNotes = [],
    allFolders = [],
    activeTierId = 'freemium',
    serviceStatus = 'STOPPED',
    ipcRenderer = null,
    onCreateNote,
    onCreateFromTemplate,
    onCreateFolder,
    onSelectNote,
    onOpenWorkspace,
    onOpenHelp,
    onOpenSettingsTab
}) {
    const tier = getTierById(activeTierId);
    const recentNotes = [...allNotes].slice(0, 5);

    return (
        <div className="flex-1 overflow-y-auto p-6 bg-slate-100/15 dark:bg-slate-900/15 backdrop-blur-md rounded-2xl border border-black/5 dark:border-white/5 shadow-inner select-none animate-in fade-in duration-300">
            <div className="max-w-3xl mx-auto flex flex-col gap-6">
                {/* Hero Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 bg-white/60 dark:bg-slate-900/60 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 flex items-center justify-center text-indigo-500 dark:text-indigo-400 text-2xl shadow-sm border border-indigo-500/25">
                            <FontAwesomeIcon icon={faFilePen} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
                                    Welcome to {appConfig.appName}
                                </h2>
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    v{appConfig.appVersion}
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {appConfig.subtitle} · {allFolders.length} notebooks · {allNotes.length} notes
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            onClick={() => onOpenSettingsTab && onOpenSettingsTab('tiers')}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
                            title="View Freemium, Basic, Pro & Max Tiers"
                        >
                            <FontAwesomeIcon icon={faCrown} /> {tier.name} Tier
                        </button>
                        <button
                            onClick={() => onOpenSettingsTab && onOpenSettingsTab('health')}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
                            title="Open Application Health Dashboard"
                        >
                            <FontAwesomeIcon icon={faHeartPulse} /> Health ({serviceStatus === 'RUNNING' ? 'Live' : 'Ready'})
                        </button>
                    </div>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={onCreateNote}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-bold shadow-md cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                        <FontAwesomeIcon icon={faPlus} /> New File
                    </button>
                    <button
                        onClick={onCreateFolder}
                        className="px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-black/10 dark:border-white/10 rounded-xl text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                        <FontAwesomeIcon icon={faFolder} /> New Notebook
                    </button>
                    {ipcRenderer && onOpenWorkspace && (
                        <button
                            onClick={onOpenWorkspace}
                            className="px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-black/10 dark:border-white/10 rounded-xl text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer transition-colors flex items-center gap-1.5"
                        >
                            <FontAwesomeIcon icon={faFolderOpen} /> Open Workspace
                        </button>
                    )}
                    <button
                        onClick={onOpenHelp}
                        className="px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-black/10 dark:border-white/10 rounded-xl text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                        <FontAwesomeIcon icon={faCircleQuestion} /> Help &amp; Shortcuts
                    </button>
                </div>

                {/* Templates + Recent Notes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white/60 dark:bg-slate-900/50 border border-black/5 dark:border-white/10 rounded-2xl p-4 space-y-3">
                        <h3 className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <FontAwesomeIcon icon={faCode} className="text-indigo-500" /> Quick-Start Templates
                        </h3>
                        <div className="grid grid-cols-2 gap-2">
                            {QUICK_TEMPLATES.map(tpl => (
                                <button
                                    key={tpl.ext}
                                    onClick={() => onCreateFromTemplate && onCreateFromTemplate(tpl)}
                                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-black/5 dark:border-white/10 text-left cursor-pointer transition-colors group"
                                >
                                    <div className="flex items-center gap-2 text-[11px] font-bold text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                                        <FontAwesomeIcon icon={tpl.icon} className="text-indigo-500" />
                                        <span>{tpl.label}</span>
                                    </div>
                                    <div className="text-[9px] font-mono text-slate-400 mt-0.5">.{tpl.ext}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="bg-white/60 dark:bg-slate-900/50 border border-black/5 dark:border-white/10 rounded-2xl p-4 space-y-3">
                        <h3 className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <FontAwesomeIcon icon={faClockRotateLeft} className="text-emerald-500" /> Workspace Files
                        </h3>
                        {recentNotes.length === 0 ? (
                            <p className="text-[10px] text-slate-400 py-4 text-center">No files created yet. Click New File to start.</p>
                        ) : (
                            <div className="space-y-1.5">
                                {recentNotes.map(note => (
                                    <button
                                        key={note.uuid}
                                        onClick={() => onSelectNote && onSelectNote(note.uuid)}
                                        className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-black/5 dark:border-white/5 flex items-center justify-between text-left cursor-pointer transition-colors"
                                    >
                                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                                            {note.title}
                                        </span>
                                        <span className="text-[9px] font-mono text-slate-400 uppercase flex-shrink-0 ml-2">
                                            {note.viewMode || 'md'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Keyboard Shortcuts Footer */}
                <div className="text-[10px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 px-1">
                    <div>
                        Press <kbd className="bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded border border-black/10 dark:border-white/10 font-mono">Ctrl + F</kbd> in editor to find &amp; replace
                    </div>
                    <div>Drag &amp; drop local files into the sidebar explorer to import</div>
                </div>
            </div>
        </div>
    );
}
