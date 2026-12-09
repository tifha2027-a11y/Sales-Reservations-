import { useMemo, useState } from 'react';
import { Check, PhoneCall, Plus, Trash2 } from 'lucide-react';
import { FollowUpTask } from '../types/assistant';

interface FollowUpsWorkspaceProps {
  tasks: FollowUpTask[];
  selectedDate: string;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAddTask: (task: Omit<FollowUpTask, 'id' | 'completed'>) => void;
}

export function FollowUpsWorkspace({
  tasks,
  selectedDate,
  onToggleTask,
  onDeleteTask,
  onAddTask,
}: FollowUpsWorkspaceProps) {
  const [filter, setFilter] = useState<'pending' | 'completed' | 'all'>('pending');
  const [showAddForm, setShowAddForm] = useState(false);

  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [time, setTime] = useState('14:00');
  const [priority, setPriority] = useState<'high' | 'normal'>('normal');
  const [note, setNote] = useState('');

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => {
        if (filter === 'pending') return !t.completed;
        if (filter === 'completed') return t.completed;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.priority !== b.priority) return a.priority === 'high' ? -1 : 1;
        return a.time.localeCompare(b.time);
      });
  }, [tasks, filter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !clientName.trim()) return;
    onAddTask({
      title: title.trim(),
      clientName: clientName.trim(),
      phone: phone.trim() || 'غير محدد',
      time,
      date: selectedDate,
      priority,
      note: note.trim() || undefined,
    });
    setTitle('');
    setClientName('');
    setPhone('');
    setNote('');
    setShowAddForm(false);
  };

  const pendingCount = tasks.filter((t) => !t.completed).length;

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            سجل المكالمات والمتابعة
          </h2>
          <p className="text-sm text-slate-500 mt-1 tabular-nums">
            {pendingCount} مهام متابعة مفتوحة · إجمالي السجل: {tasks.length}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A598E2] hover:bg-[#9384d8] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>مكالمة أو مهمة جديدة</span>
        </button>
      </div>

      {/* Inline Quick Add Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-slate-50 border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              عنوان المتابعة
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: تأكيد عرض سعر باقة الشركات"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              اسم العميل
            </label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="اسم العميل"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              رقم الجوال
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="05XXXXXXXX"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              وقت الاتصال
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              الأولوية
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'high' | 'normal')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            >
              <option value="normal">عادية</option>
              <option value="high">عاجلة</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              ملاحظة سريعة
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="تفاصيل إضافية (اختياري)"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              حفظ
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-sm hover:bg-slate-100 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
        {(
          [
            ['pending', 'مطلوب متابعتها'],
            ['completed', 'تم الإنجاز'],
            ['all', 'الكل'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              filter === key
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Checklist */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl text-sm text-slate-500">
          لا توجد مهام متابعة في هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {filtered.map((task) => (
            <div
              key={task.id}
              className="py-3.5 px-2 flex items-start justify-between gap-4 hover:bg-slate-50/80 rounded-xl transition-colors"
            >
              <button
                type="button"
                onClick={() => onToggleTask(task.id)}
                className="flex items-start gap-3.5 text-right flex-1 min-w-0 cursor-pointer group"
              >
                <span
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    task.completed
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-300 group-hover:border-slate-500'
                  }`}
                >
                  {task.completed && <Check className="w-3.5 h-3.5" />}
                </span>
                <div className="min-w-0 space-y-1">
                  <div
                    className={`text-sm font-semibold ${
                      task.completed ? 'line-through text-slate-400' : 'text-slate-900'
                    }`}
                  >
                    {task.title}
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <PhoneCall className="w-3 h-3" />
                      {task.clientName} · {task.phone}
                    </span>
                    <span>·</span>
                    <span>
                      {task.date} الساعة {task.time}
                    </span>
                    {task.priority === 'high' && !task.completed && (
                      <>
                        <span>·</span>
                        <span className="text-amber-700 font-semibold">أولوية عاجلة</span>
                      </>
                    )}
                  </div>
                  {task.note && (
                    <p className="text-xs text-slate-400">{task.note}</p>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onDeleteTask(task.id)}
                title="حذف المهمة"
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
