import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sliders,
  Trash2,
} from 'lucide-react';
import type {
  AppMakerConfig,
  AuditLogEntry,
  MakerChannel,
  MakerPlatform,
  OrphanAssetRecord,
  Recitation,
  UserProfile,
} from '../types';
import {
  appendAuditLog,
  collection,
  db,
  doc,
  fetchAuditLogs,
  getDocs,
  limit,
  query,
  saveMakerConfig,
  updateDoc,
} from '../services/firebase';
import {
  dismissOrphanAssetRecord,
  fetchOrphanAssets,
  safeDeleteRecitation,
} from '../services/studioActions';
import { toArabicDigits } from '../utils/arabicNumbers';
import { MakerSignature } from '../brand';
import {
  Button,
  EmptyState,
  IconButton,
  ListGroup,
  ListRow,
  ScreenHeader,
  Segmented,
  Sheet,
  Surface,
} from '../design/ui';
import { usePlayerStore, useUiStore, useUserDataStore } from '../stores';

type OwnerTab = 'maker' | 'users' | 'recitations' | 'orphans' | 'audit';

const PLATFORMS: Array<{ id: MakerPlatform; label: string; placeholder: string }> = [
  { id: 'email', label: 'البريد الإلكتروني', placeholder: 'name@example.com' },
  { id: 'telegram', label: 'تيليجرام', placeholder: 'https://t.me/username' },
  { id: 'whatsapp', label: 'واتساب', placeholder: 'https://wa.me/201...' },
  { id: 'youtube', label: 'يوتيوب', placeholder: 'https://youtube.com/@handle' },
  { id: 'instagram', label: 'إنستغرام', placeholder: 'https://instagram.com/handle' },
  { id: 'x', label: 'إكس (تويتر)', placeholder: 'https://x.com/handle' },
  { id: 'facebook', label: 'فيسبوك', placeholder: 'https://facebook.com/page' },
  { id: 'github', label: 'جيت هب', placeholder: 'https://github.com/username' },
  { id: 'website', label: 'موقع شخصي', placeholder: 'https://example.com' },
];

export const OwnerPage: React.FC = () => {
  const navigate = useNavigate();

  const user = useUserDataStore((s) => s.user);
  const settings = useUserDataStore((s) => s.settings);
  const recitations = usePlayerStore((s) => s.recitations);
  const makerConfig = usePlayerStore((s) => s.makerConfig);
  const showToast = useUiStore((s) => s.showToast);

  const isAuthorizedOwner = user?.role === 'owner';

  const [tab, setTab] = useState<OwnerTab>('maker');

  // Maker identity state
  const [makerDraft, setMakerDraft] = useState<AppMakerConfig>(makerConfig);
  const [savingMaker, setSavingMaker] = useState(false);
  const [newPlatform, setNewPlatform] = useState<MakerPlatform>('telegram');
  const [newLabel, setNewLabel] = useState('');
  const [newValue, setNewValue] = useState('');

  // Users state
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');

  // Recitations moderation state
  const [recFilter, setRecFilter] = useState<'all' | 'published' | 'needs_review' | 'draft'>('all');
  const [deleteTarget, setDeleteTarget] = useState<Recitation | null>(null);
  const [deletingRec, setDeletingRec] = useState(false);

  // Orphans state
  const [orphans, setOrphans] = useState<OrphanAssetRecord[]>([]);
  const [loadingOrphans, setLoadingOrphans] = useState(false);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    setMakerDraft(makerConfig);
  }, [makerConfig]);

  const loadUsers = useCallback(() => {
    setLoadingUsers(true);
    setUsersError(null);
    getDocs(query(collection(db, 'users'), limit(200)))
      .then((snap) => setUsersList(snap.docs.map((d) => d.data() as UserProfile)))
      .catch(() => setUsersError('تعذر جلب قائمة المستخدمين، تحقق من الصلاحيات.'))
      .finally(() => setLoadingUsers(false));
  }, []);

  const loadOrphans = useCallback(() => {
    setLoadingOrphans(true);
    fetchOrphanAssets(50)
      .then(setOrphans)
      .finally(() => setLoadingOrphans(false));
  }, []);

  useEffect(() => {
    if (!isAuthorizedOwner) return;
    if (tab === 'users' && usersList.length === 0 && !usersError) {
      loadUsers();
    }
    if (tab === 'orphans') {
      loadOrphans();
    }
    if (tab === 'audit') {
      setLoadingLogs(true);
      fetchAuditLogs(40)
        .then(setAuditLogs)
        .finally(() => setLoadingLogs(false));
    }
  }, [isAuthorizedOwner, tab, usersList.length, usersError, loadUsers, loadOrphans]);

  const totalListens = useMemo(
    () => recitations.reduce((acc, r) => acc + (r.listenCount || 0), 0),
    [recitations]
  );

  const filteredUsers = useMemo(
    () =>
      usersList.filter(
        (u) =>
          (u.displayName || '').toLowerCase().includes(userSearch.toLowerCase()) ||
          (u.email || '').toLowerCase().includes(userSearch.toLowerCase())
      ),
    [usersList, userSearch]
  );

  const filteredRecitations = useMemo(
    () =>
      recitations.filter((r) =>
        recFilter === 'all' ? true : (r.status || 'published') === recFilter
      ),
    [recitations, recFilter]
  );

  if (!isAuthorizedOwner || !user) {
    return (
      <div className="min-h-dvh flex flex-col">
        <ScreenHeader title="الديوان (لوحة المالك)" backTo="/more" />
        <div className="max-w-lg mx-auto px-4 py-12 w-full">
          <EmptyState
            icon={<AlertCircle className="w-7 h-7 text-[var(--danger)]" />}
            title="لوحة «الديوان» حصرية لمالك المشروع"
            description="هذه اللوحة محمية بصلاحيات المالك المعرفة في الخادم عبر roles/{uid} وCustom Claims."
            actionLabel="العودة للمزيد"
            onAction={() => navigate('/more')}
          />
        </div>
      </div>
    );
  }

  const handleAddChannel = () => {
    const val = newValue.trim();
    if (!val) return;
    if (newPlatform === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      showToast('يرجى إدخال بريد إلكتروني صحيح.', 'warning');
      return;
    }
    if (newPlatform !== 'email' && !/^https?:\/\/.+/i.test(val)) {
      showToast('يرجى إدخال رابط يبدأ بـ https:// أو http://', 'warning');
      return;
    }
    const platformLabel = PLATFORMS.find((p) => p.id === newPlatform)?.label || newPlatform;
    const ch: MakerChannel = {
      id: `ch-${Date.now()}`,
      platform: newPlatform,
      label: newLabel.trim() || platformLabel,
      value: val,
      visible: true,
      order: makerDraft.channels.length,
    };
    setMakerDraft((prev) => ({
      ...prev,
      channels: [...prev.channels, ch],
    }));
    setNewLabel('');
    setNewValue('');
  };

  const handleMoveChannel = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= makerDraft.channels.length) return;
    const copy = [...makerDraft.channels];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setMakerDraft((prev) => ({
      ...prev,
      channels: copy.map((c, i) => ({ ...c, order: i })),
    }));
  };

  const handleSaveMaker = async () => {
    setSavingMaker(true);
    try {
      await saveMakerConfig(makerDraft, user.uid);
      showToast('تم حفظ بطاقة الصانع وقنوات التواصل في السحابة بنجاح.', 'success');
    } catch {
      showToast('تعذر حفظ بطاقة الصانع. تحقق من صلاحية المالك في الخادم.', 'danger');
    } finally {
      setSavingMaker(false);
    }
  };

  const handleUpdateRecStatus = async (
    rec: Recitation,
    nextStatus: 'published' | 'needs_review' | 'draft'
  ) => {
    try {
      await updateDoc(doc(db, 'recitations', rec.id), {
        status: nextStatus,
        updatedAt: Date.now(),
      });
      await appendAuditLog({
        actorUid: user.uid,
        action: 'UPDATE_RECITATION_STATUS',
        target: `recitations/${rec.id}`,
        summary: `تغيير حالة ${rec.surahName} إلى ${nextStatus}`,
      });
      showToast(`تم تحديث حالة ${rec.surahName}.`, 'success');
    } catch {
      showToast('تعذر تغيير حالة التلاوة.', 'danger');
    }
  };

  const handleConfirmDeleteRec = async () => {
    if (!deleteTarget) return;
    setDeletingRec(true);
    try {
      await safeDeleteRecitation({ recitation: deleteTarget, actorUid: user.uid });
      showToast(`تم حذف ${deleteTarget.surahName} وإدراج ملفها في طابور اليتامى.`, 'info');
      setDeleteTarget(null);
    } catch {
      showToast('تعذر حذف التلاوة.', 'danger');
    } finally {
      setDeletingRec(false);
    }
  };

  const handleDismissOrphan = async (item: OrphanAssetRecord) => {
    try {
      await dismissOrphanAssetRecord(item.id);
      setOrphans((prev) => prev.filter((o) => o.id !== item.id));
      showToast('تمت إزالة السجل من طابور اليتامى.', 'success');
    } catch {
      showToast('تعذر إزالة السجل.', 'danger');
    }
  };

  return (
    <div className="min-h-dvh flex flex-col">
      <ScreenHeader title="الديوان (لوحة المالك)" backTo="/more" />

      <div className="max-w-5xl w-full mx-auto px-4 py-4 space-y-5">
        <Segmented
          fullWidth
          ariaLabel="أقسام الديوان"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'maker', label: 'التوقيع' },
            { value: 'users', label: 'الأدوار' },
            { value: 'recitations', label: 'التلاوات' },
            { value: 'orphans', label: 'اليتامى' },
            { value: 'audit', label: 'التدقيق' },
          ]}
        />

        {tab === 'maker' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <Surface variant="elevated" padding="lg" className="lg:col-span-7 space-y-4">
              <h2 className="font-amiri text-lg font-bold text-[var(--primary)]">
                هوية الصانع وقنوات التواصل الرسمية
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-2)] mb-1">
                    التوقيع الرسمي
                  </label>
                  <input
                    type="text"
                    value={makerDraft.makerTitle}
                    onChange={(e) =>
                      setMakerDraft((p) => ({ ...p, makerTitle: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-sm bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-2)] mb-1">
                    اسم صاحب المشروع
                  </label>
                  <input
                    type="text"
                    value={makerDraft.makerName}
                    onChange={(e) =>
                      setMakerDraft((p) => ({ ...p, makerName: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-sm bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-2)] mb-1">
                    العنوان الفرعي بالافتتاحية
                  </label>
                  <input
                    type="text"
                    value={makerDraft.introCreditSubtext || ''}
                    onChange={(e) =>
                      setMakerDraft((p) => ({ ...p, introCreditSubtext: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-sm bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-2)] mb-1">
                    نص الحقوق
                  </label>
                  <input
                    type="text"
                    value={makerDraft.copyrightText}
                    onChange={(e) =>
                      setMakerDraft((p) => ({ ...p, copyrightText: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-sm bg-[var(--surface-2)] border border-[var(--line)] text-sm"
                  />
                </div>
              </div>

              <Surface variant="inset" padding="md" className="space-y-3">
                <div className="text-xs font-semibold text-[var(--primary)]">
                  إضافة قناة تواصل
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={newPlatform}
                    onChange={(e) => setNewPlatform(e.target.value as MakerPlatform)}
                    className="min-h-[44px] px-3 rounded-sm bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="الاسم الظاهر"
                    className="min-h-[44px] px-3 rounded-sm bg-[var(--surface)] border border-[var(--line)] text-xs"
                  />
                  <input
                    type="text"
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    placeholder={PLATFORMS.find((p) => p.id === newPlatform)?.placeholder}
                    dir="ltr"
                    className="min-h-[44px] px-3 rounded-sm bg-[var(--surface)] border border-[var(--line)] text-xs"
                  />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={handleAddChannel}
                >
                  إضافة القناة
                </Button>
              </Surface>

              {makerDraft.channels.length > 0 && (
                <ListGroup title="القنوات المضافة">
                  {makerDraft.channels.map((ch, idx) => (
                    <ListRow
                      key={ch.id}
                      title={ch.label}
                      subtitle={ch.value}
                      trailing={
                        <div className="flex items-center gap-1">
                          <IconButton
                            label="لأعلى"
                            variant="ghost"
                            onClick={() => handleMoveChannel(idx, -1)}
                          >
                            <ArrowUp className="w-4 h-4" />
                          </IconButton>
                          <IconButton
                            label="لأسفل"
                            variant="ghost"
                            onClick={() => handleMoveChannel(idx, 1)}
                          >
                            <ArrowDown className="w-4 h-4" />
                          </IconButton>
                          <IconButton
                            label={ch.visible ? 'إخفاء' : 'إظهار'}
                            variant="ghost"
                            onClick={() =>
                              setMakerDraft((p) => ({
                                ...p,
                                channels: p.channels.map((c) =>
                                  c.id === ch.id ? { ...c, visible: !c.visible } : c
                                ),
                              }))
                            }
                          >
                            {ch.visible ? (
                              <Eye className="w-4 h-4 text-[var(--success)]" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </IconButton>
                          <IconButton
                            label="حذف القناة"
                            variant="ghost"
                            onClick={() =>
                              setMakerDraft((p) => ({
                                ...p,
                                channels: p.channels.filter((c) => c.id !== ch.id),
                              }))
                            }
                            className="text-[var(--danger)]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </IconButton>
                        </div>
                      }
                    />
                  ))}
                </ListGroup>
              )}

              <Button
                variant="primary"
                fullWidth
                loading={savingMaker}
                onClick={handleSaveMaker}
              >
                حفظ ونشر بطاقة الصانع
              </Button>
            </Surface>

            <Surface variant="default" padding="lg" className="lg:col-span-5 text-center space-y-3">
              <div className="text-xs font-semibold text-[var(--ink-2)]">معاينة حية</div>
              <MakerSignature
                size="md"
                label={makerDraft.makerTitle || 'بقلم إسلام رمضان'}
              />
              <p className="text-xs text-[var(--ink-2)]">
                {makerDraft.introCreditSubtext}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {makerDraft.channels
                  .filter((c) => c.visible)
                  .map((c) => (
                    <span
                      key={c.id}
                      className="px-3 py-1 rounded-sm bg-[var(--surface-2)] border border-[var(--line)] text-xs font-semibold"
                    >
                      {c.label}
                    </span>
                  ))}
              </div>
              <p className="text-xs text-[var(--ink-2)] pt-2 border-t border-[var(--line)]">
                {makerDraft.copyrightText}
              </p>
            </Surface>
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-4">
            <Surface variant="inset" padding="md" className="text-xs text-[var(--ink-2)] leading-relaxed">
              تُدار الصلاحيات العليا الموثّقة (Firebase Custom Claims ومستندات{' '}
              <span dir="ltr">roles/&#123;uid&#125;</span>) عبر أداة الخادم{' '}
              <span dir="ltr">scripts/set-role.mjs</span> لضمان التطابق بين Firestore وStorage.
            </Surface>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="ابحث بالاسم أو البريد الإلكتروني..."
                  className="w-full min-h-[44px] ps-10 pe-4 rounded-sm bg-[var(--surface)] border border-[var(--line)] text-sm"
                />
                <Search className="w-4 h-4 text-[var(--gold)] absolute start-3.5 top-1/2 -translate-y-1/2" />
              </div>
              <IconButton
                label="تحديث القائمة"
                variant="surface"
                disabled={loadingUsers}
                onClick={loadUsers}
              >
                <RefreshCw className={`w-4 h-4 ${loadingUsers ? 'animate-spin' : ''}`} />
              </IconButton>
            </div>

            {usersError && (
              <Surface
                variant="default"
                padding="sm"
                className="bg-[var(--danger-tint)] border-[var(--danger)] text-[var(--danger)] text-xs font-semibold"
              >
                {usersError}
              </Surface>
            )}

            {loadingUsers ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-[var(--ink-2)]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري تحميل المستخدمين...</span>
              </div>
            ) : filteredUsers.length === 0 ? (
              <EmptyState title="لا يوجد مستخدمون مطابقون لبحثك" />
            ) : (
              <ListGroup title={`المستخدمون (${toArabicDigits(filteredUsers.length, settings.digitsMode)})`}>
                {filteredUsers.map((u) => (
                  <ListRow
                    key={u.uid}
                    title={u.displayName || 'مستخدم'}
                    subtitle={`${u.email || u.uid}`}
                    trailing={
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-sm bg-[var(--primary-tint)] text-[var(--primary)]">
                        {u.role === 'owner'
                          ? 'مالك'
                          : u.role === 'reader'
                            ? 'قارئ'
                            : 'مستمع'}
                      </span>
                    }
                  />
                ))}
              </ListGroup>
            )}
          </div>
        )}

        {tab === 'recitations' && (
          <div className="space-y-4">
            <Segmented
              ariaLabel="تصفية التلاوات"
              value={recFilter}
              onChange={setRecFilter}
              options={[
                { value: 'all', label: 'الكل' },
                { value: 'published', label: 'منشورة' },
                { value: 'needs_review', label: 'مراجعة' },
                { value: 'draft', label: 'مسودة' },
              ]}
            />

            {filteredRecitations.length === 0 ? (
              <EmptyState title="لا توجد تلاوات في هذا التصنيف" />
            ) : (
              <ListGroup title={`التلاوات (${toArabicDigits(filteredRecitations.length, settings.digitsMode)})`}>
                {filteredRecitations.map((r) => (
                  <ListRow
                    key={r.id}
                    title={r.surahName}
                    subtitle={`${toArabicDigits(r.duration, settings.digitsMode)} ث · ${toArabicDigits(
                      r.listenCount || 0,
                      settings.digitsMode
                    )} استماع`}
                    trailing={
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`حالة ${r.surahName}`}
                          value={r.status || 'published'}
                          onChange={(e) =>
                            handleUpdateRecStatus(
                              r,
                              e.target.value as 'published' | 'needs_review' | 'draft'
                            )
                          }
                          className="min-h-[36px] px-2 rounded-sm bg-[var(--surface-2)] border border-[var(--line)] text-xs font-semibold"
                        >
                          <option value="published">منشورة</option>
                          <option value="needs_review">مراجعة</option>
                          <option value="draft">مسودة</option>
                        </select>
                        <IconButton
                          label="التزامن"
                          variant="surface"
                          onClick={() => navigate(`/studio/sync/${r.id}`)}
                        >
                          <Sliders className="w-4 h-4 text-[var(--primary)]" />
                        </IconButton>
                        <IconButton
                          label="حذف آمن"
                          variant="ghost"
                          onClick={() => setDeleteTarget(r)}
                          className="text-[var(--danger)]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </IconButton>
                      </div>
                    }
                  />
                ))}
              </ListGroup>
            )}
          </div>
        )}

        {tab === 'orphans' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[var(--ink-2)]">
                مسارات التخزين التي حُذفت أو استُبدلت لإزالتها لاحقًا من Firebase Storage بأمان.
              </p>
              <IconButton label="تحديث اليتامى" variant="surface" onClick={loadOrphans}>
                <RefreshCw className={`w-4 h-4 ${loadingOrphans ? 'animate-spin' : ''}`} />
              </IconButton>
            </div>

            {orphans.length === 0 ? (
              <EmptyState title="طابور الملفات اليتيمة فارغ" />
            ) : (
              <ListGroup title="الملفات المدرجة للتنظيف">
                {orphans.map((o) => (
                  <ListRow
                    key={o.id}
                    title={o.storagePath}
                    subtitle={`سورة ${toArabicDigits(o.surahNumber, settings.digitsMode)} · ${
                      o.reason === 'replaced' ? 'استبدال' : 'حذف'
                    }`}
                    trailing={
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleDismissOrphan(o)}
                      >
                        تمت المعالجة
                      </Button>
                    }
                  />
                ))}
              </ListGroup>
            )}
          </div>
        )}

        {tab === 'audit' && (
          <div className="space-y-4">
            <Surface variant="inset" padding="md" className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <span className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[var(--gold)]" />
                <span>سجل الإجراءات الإدارية والرقابية</span>
              </span>
              <span className="text-[var(--primary)]">
                إجمالي الاستماع: {toArabicDigits(totalListens, settings.digitsMode)}
              </span>
            </Surface>

            {loadingLogs ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-[var(--ink-2)]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري جلب السجل...</span>
              </div>
            ) : auditLogs.length === 0 ? (
              <EmptyState title="لا توجد عمليات مسجلة في السجل حتى الآن" />
            ) : (
              <ListGroup title="أحدث العمليات">
                {auditLogs.map((log) => (
                  <ListRow
                    key={log.id}
                    title={log.summary}
                    subtitle={`${log.action} · ${log.target}`}
                    trailing={
                      <span className="text-xs text-[var(--ink-2)]">
                        {new Date(log.timestamp).toLocaleDateString('ar-EG')}
                      </span>
                    }
                  />
                ))}
              </ListGroup>
            )}
          </div>
        )}
      </div>

      <Sheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="تأكيد حذف التلاوة"
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              إلغاء
            </Button>
            <Button variant="danger" loading={deletingRec} onClick={handleConfirmDeleteRec}>
              حذف نهائي
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--ink)]">
          هل أنت متأكد من حذف تلاوة <strong>{deleteTarget?.surahName}</strong> نهائيًا؟ سيُدرج مسار التخزين إن وُجد في طابور اليتامى.
        </p>
      </Sheet>
    </div>
  );
};
