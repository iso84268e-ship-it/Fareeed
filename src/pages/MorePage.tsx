import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Bell,
  Clock,
  Compass,
  Crown,
  ExternalLink,
  HardDrive,
  HeartHandshake,
  Mail,
  Mic,
  Settings,
  Shield,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import {
  AUDIO_CACHE_UPDATED_EVENT,
  getCachedStorageBytes,
} from '../services/audioCache';
import {
  loadNotificationInbox,
  markInboxAllRead,
  type NotificationInboxItem,
} from '../services/notificationPlanner';
import { toArabicDigits } from '../utils/arabicNumbers';
import { MakerSignature } from '../brand';
import { PWAInstallRow } from '../components/PWAInstallButton';
import {
  Button,
  EmptyState,
  ListGroup,
  ListRow,
  ScreenHeader,
  Sheet,
  Surface,
} from '../design/ui';
import { useDownloadsStore, usePlayerStore, useUiStore, useUserDataStore } from '../stores';

export const MorePage: React.FC = () => {
  const navigate = useNavigate();

  const user = useUserDataStore((s) => s.user);
  const settings = useUserDataStore((s) => s.settings);
  const makerConfig = usePlayerStore((s) => s.makerConfig);
  const downloadedCount = useDownloadsStore((s) => s.downloadedCount);
  const setAuthSheetOpen = useUiStore((s) => s.setAuthSheetOpen);
  const setLogoutModalOpen = useUiStore((s) => s.setLogoutModalOpen);
  const setLegalDoc = useUiStore((s) => s.setLegalDoc);

  const [cachedMb, setCachedMb] = useState<string | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [inboxItems, setInboxItems] = useState<NotificationInboxItem[]>(() =>
    loadNotificationInbox()
  );

  const isOwner = user?.role === 'owner';
  const isReader = isOwner || user?.role === 'reader';
  const unreadCount = inboxItems.filter((i) => !i.read).length;

  useEffect(() => {
    const refresh = () => {
      getCachedStorageBytes()
        .then((bytes) => {
          setCachedMb(bytes > 0 ? (bytes / (1024 * 1024)).toFixed(1) : null);
        })
        .catch(() => {});
    };
    refresh();
    window.addEventListener(AUDIO_CACHE_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(AUDIO_CACHE_UPDATED_EVENT, refresh);
  }, [downloadedCount]);

  const roleLabel =
    user?.role === 'owner'
      ? 'مالك المنصة'
      : user?.role === 'reader'
      ? 'القارئ'
      : 'مستمع كريم';

  const visibleChannels = makerConfig.channels
    .filter((ch) => ch.visible)
    .sort((a, b) => a.order - b.order);

  const openInbox = () => {
    setInboxItems(loadNotificationInbox());
    setInboxOpen(true);
  };

  return (
    <div className="min-h-dvh flex flex-col">
      <ScreenHeader
        title="المزيد"
        action={
          <Button
            variant="ghost"
            size="sm"
            icon={<Bell className="w-4 h-4" />}
            onClick={openInbox}
          >
            {unreadCount > 0
              ? `التنبيهات (${toArabicDigits(unreadCount, settings.digitsMode)})`
              : 'التنبيهات'}
          </Button>
        }
      />

      <div className="max-w-3xl w-full mx-auto px-4 py-4 space-y-5">
        {/* Account Card */}
        <Surface variant="elevated" padding="md" className="flex items-center justify-between gap-3">
          {user ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[var(--primary)] text-[var(--on-primary)] font-semibold flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'م').charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--ink)] truncate">
                    {user.displayName || 'مستخدم مسجّل'}
                  </div>
                  <div className="text-xs text-[var(--ink-2)] truncate">
                    {roleLabel}
                    {user.email ? ` · ${user.email}` : ''}
                  </div>
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setLogoutModalOpen(true)}>
                إدارة الحساب
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--primary)] flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--ink)]">حساب المستمع</div>
                  <div className="text-xs text-[var(--ink-2)]">
                    سجّل الدخول لمزامنة العلامات والسجل بين أجهزتك
                  </div>
                </div>
              </div>
              <Button variant="primary" size="sm" onClick={() => setAuthSheetOpen(true)}>
                تسجيل الدخول
              </Button>
            </>
          )}
        </Surface>

        {/* Primary Islamic & App Tools */}
        <ListGroup title="الأقسام والأدوات">
          <ListRow
            title="مواقيت الصلاة والقبلة"
            subtitle="المواقيت اليومية والتقويم الشهري واتجاه القبلة"
            leading={<Compass className="w-5 h-5 text-[var(--primary)]" />}
            onClick={() => navigate('/prayer')}
          />
          <ListRow
            title="حصن المسلم والأذكار"
            subtitle="أذكار الصباح والمساء والأدعية المأثورة"
            leading={<HeartHandshake className="w-5 h-5 text-[var(--primary)]" />}
            onClick={() => navigate('/azkar')}
          />
          <ListRow
            title="المسبحة الإلكترونية"
            subtitle="عدّاد التسبيح والأهداف اليومية"
            leading={<Sparkles className="w-5 h-5 text-[var(--primary)]" />}
            onClick={() => navigate('/tasbeeh')}
          />
          <ListRow
            title="التلاوات المحفوظة دون اتصال"
            subtitle={
              downloadedCount > 0
                ? `${toArabicDigits(downloadedCount, settings.digitsMode)} سور محفوظة${
                    cachedMb ? ` · ${toArabicDigits(cachedMb, settings.digitsMode)} م.ب` : ''
                  }`
                : 'المصحف متاح كاملًا بلا إنترنت · إدارة التنزيلات'
            }
            leading={<HardDrive className="w-5 h-5 text-[var(--primary)]" />}
            onClick={() => navigate('/quran')}
          />
          <ListRow
            title="عن القارئ الشيخ فريد حسين"
            subtitle="السيرة الذاتية والقنوات الرسمية"
            leading={<Clock className="w-5 h-5 text-[var(--primary)]" />}
            onClick={() => navigate('/about')}
          />
          <ListRow
            title="الإعدادات والمظهر والمزامنة"
            subtitle="سمات سكينة، الخط، الإشعارات، ومعايرة البلوتوث"
            leading={<Settings className="w-5 h-5 text-[var(--primary)]" />}
            onClick={() => navigate('/settings')}
          />
          <PWAInstallRow />
        </ListGroup>

        {/* Conditional Reader / Owner Dashboards */}
        {(isReader || isOwner) && (
          <ListGroup title="لوحات الإدارة المخوّلة">
            {isReader && (
              <ListRow
                title="الاستوديو (لوحة القارئ)"
                subtitle="رفع التلاوات، تعديلها، ومزامنة الآيات والكلمات"
                leading={<Mic className="w-5 h-5 text-[var(--primary)]" />}
                onClick={() => navigate('/studio')}
              />
            )}
            {isOwner && (
              <ListRow
                title="الديوان (لوحة المالك)"
                subtitle="توقيع الصانع، القنوات، الصلاحيات، وسجل التدقيق"
                leading={<Crown className="w-5 h-5 text-[var(--gold)]" />}
                onClick={() => navigate('/owner')}
              />
            )}
          </ListGroup>
        )}

        {/* Maker Signature & Channels */}
        <Surface variant="default" padding="md" className="text-center space-y-3">
          <MakerSignature size="md" label={makerConfig.makerTitle || 'بقلم إسلام رمضان'} />
          <p className="text-xs text-[var(--ink-2)]">
            {makerConfig.introCreditSubtext || 'تطبيق تلاوات القارئ فريد حسين'}
          </p>

          {visibleChannels.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {visibleChannels.map((ch) => {
                const isEmail =
                  ch.platform === 'email' || (!ch.value.startsWith('http') && ch.value.includes('@'));
                const href = isEmail
                  ? `mailto:${ch.value}`
                  : /^https?:\/\//i.test(ch.value)
                  ? ch.value
                  : `https://${ch.value}`;
                return (
                  <a
                    key={ch.id}
                    href={href}
                    target={isEmail ? undefined : '_blank'}
                    rel={isEmail ? undefined : 'noopener noreferrer'}
                    className="min-h-[38px] px-3 py-1.5 rounded-sm bg-[var(--surface-2)] border border-[var(--line)] text-xs font-semibold text-[var(--primary)] inline-flex items-center gap-1.5"
                  >
                    {isEmail ? <Mail className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                    <span>{ch.label}</span>
                  </a>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-[var(--line)] flex flex-wrap items-center justify-center gap-4 text-xs text-[var(--ink-2)]">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-[var(--primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>سياسة الخصوصية</span>
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-[var(--primary)] cursor-pointer"
            >
              شروط الاستخدام
            </button>
          </div>

          <p className="text-xs text-[var(--ink-2)]">{makerConfig.copyrightText}</p>
        </Surface>
      </div>

      {/* Notification Inbox Sheet */}
      <Sheet
        open={inboxOpen}
        onClose={() => setInboxOpen(false)}
        title="سجل التنبيهات"
        footer={
          inboxItems.length > 0 ? (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setInboxItems(markInboxAllRead())}
            >
              تحديد الكل كمقروء
            </Button>
          ) : undefined
        }
      >
        {inboxItems.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-6 h-6" />}
            title="لا توجد تنبيهات مسجلة"
            description="ستظهر هنا تنبيهات المواقيت المجدولة وتحديثات التطبيق."
          />
        ) : (
          <ListGroup>
            {inboxItems.map((item) => (
              <ListRow
                key={item.id}
                title={item.title}
                subtitle={item.body}
                trailing={
                  !item.read ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]" />
                  ) : undefined
                }
              />
            ))}
          </ListGroup>
        )}
      </Sheet>
    </div>
  );
};
