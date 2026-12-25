import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from 'react';
import {
    AlertTriangle,
    Bot,
    Database,
    MessageSquare,
    RefreshCw,
    Send,
    ShieldAlert,
    TrendingUp,
    Users,
    Wallet,
    Zap,
} from 'lucide-react';
import api from '@/api/client';

function Panel({ title, icon: Icon, children, action }) {
    return (
        <section className="glass-card p-3 sm:p-5">
            <div className="flex items-center gap-2 mb-3">
                <Icon size={17} className="text-brand-400" />
                <h2 className="text-sm font-semibold text-surface-100">{title}</h2>
                {action && <div className="ml-auto">{action}</div>}
            </div>
            {children}
        </section>
    );
}

function MiniMetric({ label, value, tone = 'brand' }) {
    const toneClass = {
        brand: 'text-brand-400 bg-brand-500/10',
        emerald: 'text-emerald-400 bg-emerald-500/10',
        amber: 'text-amber-400 bg-amber-500/10',
        rose: 'text-rose-400 bg-rose-500/10',
        cyan: 'text-cyan-400 bg-cyan-500/10',
    }[tone];
    return (
        <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
            <p className="text-[10px] text-surface-200/45">{label}</p>
            <p className={`mt-1 inline-flex rounded-lg px-2 py-1 text-sm font-bold tabular-nums ${toneClass}`}>{value}</p>
        </div>
    );
}

function OperationsCenter({ health, overview, wsConnected, liveStats }) {
    const { t: tr } = useTranslation();
    const healthState = health?.status === 'ok' ? 'Operational' : 'Degraded';
    const eventLoopLag = Number(health?.eventLoopLagMs || 0);
    return (
        <Panel title={tr('dashboard.ui.operationsCenter')} icon={Bot}>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <MiniMetric label={tr('dashboard.ui.botStatus')} value={healthState} tone={health?.status === 'ok' ? 'emerald' : 'amber'} />
                <MiniMetric label="WebSocket" value={wsConnected ? tr('dashboard.ui.liveStatus') : tr('dashboard.ui.offline')} tone={wsConnected ? 'emerald' : 'rose'} />
                <MiniMetric label={tr('dashboard.ui.telegramLatency')} value={overview?.telegramLatencyMs >= 0 ? `${overview.telegramLatencyMs}ms` : 'n/a'} tone={overview?.telegramLatencyMs > 500 ? 'amber' : 'cyan'} />
                <MiniMetric label={tr('dashboard.ui.eventLoop')} value={`${eventLoopLag}ms`} tone={eventLoopLag > 50 ? 'rose' : 'emerald'} />
                <MiniMetric label="DB" value={health?.db || 'unknown'} tone={health?.db === 'ok' ? 'emerald' : 'amber'} />
                <MiniMetric label={tr('dashboard.ui.queue')} value={health?.queue?.mode || 'memory'} tone="brand" />
                <MiniMetric label={tr('dashboard.ui.activeAlerts')} value={liveStats?.alertsCount ?? 'n/a'} tone={(liveStats?.alertsCount || 0) > 0 ? 'amber' : 'emerald'} />
                <MiniMetric label={tr('dashboard.ui.heap')} value={health?.memory?.heapUsed || 'n/a'} tone="cyan" />
            </div>
        </Panel>
    );
}

function ExecutiveSummary({ overview, health, liveStats }) {
    const { t: tr } = useTranslation();
    return (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <Panel title={tr('dashboard.ui.today')} icon={Zap}>
                <div className="grid grid-cols-2 gap-2">
                    <MiniMetric label={tr('dashboard.ui.newUsers')} value={overview?.newUsersToday || 0} tone="emerald" />
                    <MiniMetric label={tr('dashboard.ui.commands')} value={overview?.commandsToday || 0} tone="cyan" />
                </div>
            </Panel>
            <Panel title={tr('dashboard.ui.risk')} icon={ShieldAlert}>
                <div className="grid grid-cols-2 gap-2">
                    <MiniMetric label={tr('dashboard.ui.alerts')} value={liveStats?.alertsCount ?? 0} tone={(liveStats?.alertsCount || 0) > 0 ? 'amber' : 'emerald'} />
                    <MiniMetric label={tr('dashboard.ui.lag')} value={`${health?.eventLoopLagMs || 0}ms`} tone={(health?.eventLoopLagMs || 0) > 50 ? 'rose' : 'emerald'} />
                </div>
            </Panel>
            <Panel title={tr('dashboard.ui.growth')} icon={TrendingUp}>
                <div className="grid grid-cols-2 gap-2">
                    <MiniMetric label={tr('dashboard.ui.users')} value={overview?.totalUsers || 0} tone="brand" />
                    <MiniMetric label={tr('dashboard.ui.groups')} value={overview?.totalGroups || 0} tone="cyan" />
                </div>
            </Panel>
            <Panel title={tr('dashboard.ui.system')} icon={Database}>
                <div className="grid grid-cols-2 gap-2">
                    <MiniMetric label="DB" value={health?.db || 'unknown'} tone={health?.db === 'ok' ? 'emerald' : 'amber'} />
                    <MiniMetric label="RSS" value={health?.memory?.rss || 'n/a'} tone="brand" />
                </div>
            </Panel>
        </div>
    );
}

function CommandCenter({ onRefresh }) {
    const { t: tr } = useTranslation();
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [result, setResult] = useState('');

    const sendBroadcast = async (mode) => {
        if (!message.trim()) return;
        const target = mode === 'users' ? 'all users' : 'all groups';
        if (!window.confirm(`Send this message to ${target}?`)) return;
        setSending(true);
        setResult('');
        try {
            const res = mode === 'users'
                ? await api.broadcastToUsers(message.trim())
                : await api.broadcastMessage(message.trim());
            setResult(`Sent ${res.sent ?? res.success ?? 0}${res.failed != null ? `, failed ${res.failed}` : ''}`);
            setMessage('');
            onRefresh?.();
        } catch (err) {
            setResult(err.message);
        } finally {
            setSending(false);
        }
    };

    return (
        <Panel title={tr('dashboard.ui.commandCenter')} icon={Send}>
            <div className="space-y-3">
                <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={3}
                    className="input-field resize-none text-sm"
                    placeholder={tr('dashboard.ui.prepareABroadcastMessage')}
                />
                <div className="flex flex-wrap items-center gap-2">
                    <button disabled={sending || !message.trim()} onClick={() => sendBroadcast('users')} className="btn-primary !py-2 !px-3 text-xs disabled:opacity-40">
                        {tr('dashboard.ui.messageUsers')}
                    </button>
                    <button disabled={sending || !message.trim()} onClick={() => sendBroadcast('groups')} className="btn-secondary !py-2 !px-3 text-xs disabled:opacity-40">
                        {tr('dashboard.ui.groups')}
                    </button>
                    {result && <span className="text-xs text-surface-200/45">{result}</span>}
                </div>
            </div>
        </Panel>
    );
}

function GroupControlRoom() {
    const { t: tr } = useTranslation();
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState('');

    const fetchGroups = async () => {
        setLoading(true);
        try {
            const res = await api.getGroups({ limit: 5, sort: 'members' });
            const topGroups = (res.groups || [])
                .slice()
                .sort((a, b) => Number(b.memberCount || 0) - Number(a.memberCount || 0))
                .slice(0, 5);
            setGroups(topGroups);
        } catch (err) {
            setStatus(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchGroups(); }, []);

    const sync = async (chatId) => {
        setStatus('Syncing group...');
        try {
            await api.syncGroupMembers(chatId);
            setStatus('Member sync queued');
            fetchGroups();
        } catch (err) {
            setStatus(err.message);
        }
    };

    return (
        <Panel
            title={tr('dashboard.ui.groupControlRoom')}
            icon={MessageSquare}
            action={<button onClick={fetchGroups} className="text-surface-200/35 hover:text-brand-400"><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /></button>}
        >
            <div className="space-y-2">
                {groups.length === 0 && <p className="py-4 text-center text-xs text-surface-200/35">{tr('dashboard.ui.noGroupsLoaded')}</p>}
                {groups.map(group => (
                    <div key={group.chatId} className="flex items-center gap-3 rounded-xl bg-white/[0.02] border border-white/5 px-3 py-2">
                        <Users size={15} className="text-cyan-400 shrink-0" />
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-surface-100 truncate">{group.title || group.chatId}</p>
                            <p className="text-[10px] text-surface-200/35">{group.memberCount || 0} {tr('dashboard.ui.members')}</p>
                        </div>
                        <button onClick={() => sync(group.chatId)} className="btn-secondary !px-2 !py-1 text-[10px]">{tr('dashboard.ui.sync')}</button>
                    </div>
                ))}
                {status && <p className="text-xs text-surface-200/40">{status}</p>}
            </div>
        </Panel>
    );
}

function PortfolioRiskPanel({ liveStats }) {
    const { t: tr } = useTranslation();
    const portfolio = Number(liveStats?.portfolio || 0);
    return (
        <Panel title={tr('dashboard.ui.portfolioRisk')} icon={Wallet}>
            <div className="grid grid-cols-2 gap-2">
                <MiniMetric label={tr('dashboard.ui.trackedValue')} value={portfolio ? `$${portfolio.toFixed(2)}` : '$0.00'} tone="brand" />
                <MiniMetric label={tr('dashboard.ui.preTradeChecks')} value="Required" tone={portfolio > 0 ? 'amber' : 'emerald'} />
                <MiniMetric label={tr('dashboard.ui.tokenScan')} value="Use before swap" tone="cyan" />
                <MiniMetric label={tr('dashboard.ui.pinActions')} value="Protected" tone="emerald" />
            </div>
        </Panel>
    );
}

export default function DashboardOpsPanels({ ownerMode, overview, health, liveStats, wsConnected, onRefresh }) {
    const { t: tr } = useTranslation();
    const showOwnerPanels = ownerMode && overview && health;
    const riskCount = useMemo(() => {
        let count = 0;
        if (health?.status && health.status !== 'ok') count++;
        if ((health?.eventLoopLagMs || 0) > 50) count++;
        if ((liveStats?.alertsCount || 0) > 0) count++;
        return count;
    }, [health, liveStats]);

    if (!showOwnerPanels) {
        return <PortfolioRiskPanel liveStats={liveStats} />;
    }

    return (
        <div className="space-y-4">
            <ExecutiveSummary overview={overview} health={health} liveStats={liveStats} />
            <OperationsCenter health={health} overview={overview} wsConnected={wsConnected} liveStats={liveStats} />
            {riskCount > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                    <AlertTriangle size={14} />
                    {tr('dashboard.ui.riskReview', { count: riskCount })}
                </div>
            )}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                <CommandCenter onRefresh={onRefresh} />
                <GroupControlRoom />
                <PortfolioRiskPanel liveStats={liveStats} />
            </div>
        </div>
    );
}
