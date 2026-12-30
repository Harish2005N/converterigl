import * as Icons from 'lucide-react'

export default function ToolCard({ tool, onClick }) {
  const Icon = Icons[tool.icon] || Icons.File
  return (
    <button
      onClick={() => onClick(tool.slug)}
      className="group flex flex-col items-start rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
    >
      <div className="flex w-full items-center justify-between">
        <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tool.color}`}>
          <Icon size={22} />
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
          {tool.clientSide ? 'Browser' : 'Server'}
        </span>
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
        {tool.title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
        {tool.description}
      </p>
    </button>
  )
}
