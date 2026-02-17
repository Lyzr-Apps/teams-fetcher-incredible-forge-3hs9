'use client'

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { BsChatDots, BsPeople, BsHash, BsSend, BsArrowClockwise, BsEnvelope, BsBuilding, BsPersonBadge, BsLightning, BsChatLeftText, BsShieldLock, BsGlobe, BsClock, BsChevronRight, BsExclamationTriangle, BsInfoCircle } from 'react-icons/bs'
import { HiOutlineSparkles } from 'react-icons/hi2'

// ─── Constants ───────────────────────────────────────────────────────────────
const AGENT_ID = '69945d1561d07f743673335d'

// ─── TypeScript Interfaces ───────────────────────────────────────────────────
interface Contact {
  name: string
  email: string
  role: string
  team: string
}

interface TeamsMessage {
  sender: string
  content: string
  timestamp: string
  channel: string
}

interface Channel {
  name: string
  team: string
  type: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  contacts?: Contact[]
  messages?: TeamsMessage[]
  channels?: Channel[]
  responseType?: string
}

// ─── Markdown Renderer ──────────────────────────────────────────────────────

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif text-foreground">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 font-serif text-foreground">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 font-serif text-foreground">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed text-muted-foreground">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed text-muted-foreground">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed text-muted-foreground">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ─── Initials helper ─────────────────────────────────────────────────────────

function getInitials(name: string): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

// ─── Sample Data ─────────────────────────────────────────────────────────────

const SAMPLE_CONTACTS: Contact[] = [
  { name: 'Alice Whitman', email: 'alice.whitman@contoso.com', role: 'Product Manager', team: 'Product' },
  { name: 'Marcus Chen', email: 'marcus.chen@contoso.com', role: 'Senior Engineer', team: 'Engineering' },
  { name: 'Sofia Rodriguez', email: 'sofia.rodriguez@contoso.com', role: 'UX Designer', team: 'Design' },
  { name: 'James Okafor', email: 'james.okafor@contoso.com', role: 'Data Analyst', team: 'Analytics' },
  { name: 'Priya Sharma', email: 'priya.sharma@contoso.com', role: 'QA Lead', team: 'Engineering' },
  { name: 'Liam Bennett', email: 'liam.bennett@contoso.com', role: 'Marketing Director', team: 'Marketing' },
]

const SAMPLE_CHANNELS: Channel[] = [
  { name: 'General', team: 'All Company', type: 'public' },
  { name: 'Engineering Updates', team: 'Engineering', type: 'public' },
  { name: 'Design Reviews', team: 'Design', type: 'private' },
  { name: 'Sprint Planning', team: 'Product', type: 'private' },
  { name: 'Water Cooler', team: 'All Company', type: 'public' },
]

const SAMPLE_MESSAGES: TeamsMessage[] = [
  { sender: 'Alice Whitman', content: 'The Q3 roadmap review is scheduled for Thursday at 2 PM.', timestamp: '2025-02-14T14:30:00Z', channel: 'General' },
  { sender: 'Marcus Chen', content: 'Deployed v2.4.1 to staging. All tests passing.', timestamp: '2025-02-14T11:15:00Z', channel: 'Engineering Updates' },
  { sender: 'Sofia Rodriguez', content: 'New design system components are ready for review.', timestamp: '2025-02-13T16:45:00Z', channel: 'Design Reviews' },
]

const SAMPLE_CHAT: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'Show my contacts',
    timestamp: new Date('2025-02-14T09:00:00Z'),
  },
  {
    id: 'sample-2',
    role: 'assistant',
    content: 'Here are your Teams contacts:',
    timestamp: new Date('2025-02-14T09:00:05Z'),
    contacts: SAMPLE_CONTACTS.slice(0, 3),
    responseType: 'contacts',
  },
  {
    id: 'sample-3',
    role: 'user',
    content: 'Any recent messages?',
    timestamp: new Date('2025-02-14T09:01:00Z'),
  },
  {
    id: 'sample-4',
    role: 'assistant',
    content: 'Here are the latest messages from your Teams channels:',
    timestamp: new Date('2025-02-14T09:01:05Z'),
    messages: SAMPLE_MESSAGES,
    responseType: 'messages',
  },
]

// ─── Inline Contact Card (for chat) ─────────────────────────────────────────

function InlinContactCard({ contact }: { contact: Contact }) {
  return (
    <div className="flex items-center gap-3 bg-secondary/60 border border-border rounded-lg p-3 transition-all duration-200 hover:border-accent/40">
      <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-accent-foreground text-xs font-semibold flex-shrink-0">
        {getInitials(contact.name)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold font-serif text-foreground truncate">{contact.name}</p>
        <p className="text-xs text-muted-foreground truncate">{contact.role || 'No role specified'}</p>
      </div>
      {contact.team && (
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-accent/20 text-accent-foreground border border-accent/30 flex-shrink-0">
          {contact.team}
        </span>
      )}
    </div>
  )
}

// ─── Inline Message Card (for chat) ─────────────────────────────────────────

function InlineMessageCard({ msg }: { msg: TeamsMessage }) {
  return (
    <div className="bg-secondary/60 border border-border rounded-lg p-3 transition-all duration-200 hover:border-accent/40">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm font-semibold text-foreground">{msg.sender || 'Unknown'}</span>
        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
          <BsClock className="w-2.5 h-2.5" />
          {msg.timestamp || 'N/A'}
        </span>
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">{msg.content || ''}</p>
      {msg.channel && (
        <div className="mt-2 flex items-center gap-1">
          <BsHash className="w-3 h-3 text-accent" />
          <span className="text-[10px] text-accent">{msg.channel}</span>
        </div>
      )}
    </div>
  )
}

// ─── Inline Channel Badge (for chat) ────────────────────────────────────────

function InlineChannelBadge({ channel }: { channel: Channel }) {
  const isPrivate = channel.type?.toLowerCase() === 'private'
  return (
    <div className="inline-flex items-center gap-2 bg-secondary/60 border border-border rounded-lg px-3 py-2 transition-all duration-200 hover:border-accent/40">
      {isPrivate ? (
        <BsShieldLock className="w-3.5 h-3.5 text-accent" />
      ) : (
        <BsGlobe className="w-3.5 h-3.5 text-accent" />
      )}
      <span className="text-sm font-medium text-foreground">{channel.name}</span>
      {channel.team && (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
          {channel.team}
        </span>
      )}
      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isPrivate ? 'bg-destructive/20 text-destructive-foreground' : 'bg-accent/20 text-accent-foreground'}`}>
        {channel.type || 'unknown'}
      </span>
    </div>
  )
}

// ─── Chat Bubble ─────────────────────────────────────────────────────────────

function ChatBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div className={`flex gap-3 max-w-[85%] ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        {/* Avatar */}
        {!isUser && (
          <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center flex-shrink-0 mt-1">
            <HiOutlineSparkles className="w-4 h-4 text-accent-foreground" />
          </div>
        )}
        {isUser && (
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0 mt-1">
            <BsPersonBadge className="w-4 h-4 text-muted-foreground" />
          </div>
        )}

        {/* Content */}
        <div className={`rounded-xl px-4 py-3 ${isUser ? 'bg-accent text-accent-foreground' : 'bg-card border border-border'}`}>
          {/* Summary / Text */}
          {msg.content && (
            <div className={isUser ? 'text-sm leading-relaxed' : ''}>
              {isUser ? msg.content : renderMarkdown(msg.content)}
            </div>
          )}

          {/* Inline contacts */}
          {Array.isArray(msg.contacts) && msg.contacts.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Contacts</p>
              {msg.contacts.map((c, i) => (
                <InlinContactCard key={i} contact={c} />
              ))}
            </div>
          )}

          {/* Inline messages */}
          {Array.isArray(msg.messages) && msg.messages.length > 0 && (
            <div className="mt-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Messages</p>
              {msg.messages.map((m, i) => (
                <InlineMessageCard key={i} msg={m} />
              ))}
            </div>
          )}

          {/* Inline channels */}
          {Array.isArray(msg.channels) && msg.channels.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide w-full mb-1">Channels</p>
              {msg.channels.map((ch, i) => (
                <InlineChannelBadge key={i} channel={ch} />
              ))}
            </div>
          )}

          {/* Timestamp */}
          <p className={`text-[10px] mt-2 ${isUser ? 'text-accent-foreground/60' : 'text-muted-foreground'}`}>
            {msg.timestamp instanceof Date ? msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function LoadingSkeleton() {
  return (
    <div className="flex justify-start mb-4">
      <div className="flex gap-3 max-w-[70%]">
        <div className="w-8 h-8 rounded-full bg-accent/50 animate-pulse flex-shrink-0 mt-1" />
        <div className="bg-card border border-border rounded-xl px-4 py-3 space-y-2 min-w-[200px]">
          <div className="h-3 bg-muted rounded w-3/4 animate-pulse" />
          <div className="h-3 bg-muted rounded w-full animate-pulse" />
          <div className="h-3 bg-muted rounded w-1/2 animate-pulse" />
        </div>
      </div>
    </div>
  )
}

// ─── Contact Card (for directory) ────────────────────────────────────────────

function ContactCard({ contact }: { contact: Contact }) {
  return (
    <div className="bg-card border border-border rounded-xl p-5 transition-all duration-300 hover:border-accent/40 hover:shadow-lg hover:shadow-accent/5 group">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center text-accent-foreground text-sm font-bold flex-shrink-0 transition-transform duration-300 group-hover:scale-105">
          {getInitials(contact.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold font-serif text-foreground truncate">{contact.name}</h3>
          {contact.role && (
            <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1.5">
              <BsPersonBadge className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">{contact.role}</span>
            </p>
          )}
          {contact.email && (
            <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5">
              <BsEnvelope className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">{contact.email}</span>
            </p>
          )}
          {contact.team && (
            <div className="mt-2.5">
              <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-accent/15 text-accent-foreground border border-accent/25">
                <BsBuilding className="w-3 h-3" />
                {contact.team}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Channel Row (for channel list) ─────────────────────────────────────────

function ChannelRow({ channel }: { channel: Channel }) {
  const isPrivate = channel.type?.toLowerCase() === 'private'
  return (
    <div className="flex items-center gap-4 bg-card border border-border rounded-xl px-5 py-4 transition-all duration-300 hover:border-accent/40 hover:shadow-lg hover:shadow-accent/5 group">
      <div className="w-10 h-10 rounded-lg bg-accent/15 flex items-center justify-center flex-shrink-0 transition-all duration-300 group-hover:bg-accent/25">
        {isPrivate ? (
          <BsShieldLock className="w-5 h-5 text-accent" />
        ) : (
          <BsHash className="w-5 h-5 text-accent" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-semibold font-serif text-foreground">{channel.name}</h3>
        {channel.team && (
          <p className="text-xs text-muted-foreground mt-0.5">{channel.team}</p>
        )}
      </div>
      <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-medium ${isPrivate ? 'bg-muted text-muted-foreground' : 'bg-accent/15 text-accent-foreground'}`}>
        {channel.type || 'public'}
      </span>
      <BsChevronRight className="w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5" />
    </div>
  )
}

// ─── Empty State ─────────────────────────────────────────────────────────────

function EmptyState({ icon, title, description, actionLabel, onAction }: {
  icon: React.ReactNode
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-5">
        {icon}
      </div>
      <h3 className="text-lg font-bold font-serif text-foreground mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-5 px-5 py-2.5 bg-accent text-accent-foreground rounded-lg text-sm font-medium transition-all duration-200 hover:brightness-110 flex items-center gap-2"
        >
          <BsChatDots className="w-4 h-4" />
          {actionLabel}
        </button>
      )}
    </div>
  )
}

// ─── Main Page Component ─────────────────────────────────────────────────────

export default function Page() {
  // ─── State ──────────────────────────────────────────────────────────────────
  const [activeView, setActiveView] = useState<'chat' | 'contacts' | 'channels'>('chat')
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [channels, setChannels] = useState<Channel[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId] = useState(() => {
    if (typeof window !== 'undefined') {
      return crypto.randomUUID()
    }
    return 'fallback-session'
  })
  const [contactSearch, setContactSearch] = useState('')
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const chatEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // ─── Auto-scroll chat ───────────────────────────────────────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory, isLoading])

  // ─── Derived data ──────────────────────────────────────────────────────────
  const displayContacts = sampleMode ? SAMPLE_CONTACTS : contacts
  const displayChannels = sampleMode ? SAMPLE_CHANNELS : channels
  const displayChat = sampleMode ? SAMPLE_CHAT : chatHistory

  const filteredContacts = useMemo(() => {
    if (!contactSearch.trim()) return displayContacts
    const q = contactSearch.toLowerCase()
    return displayContacts.filter(
      (c) =>
        (c.name?.toLowerCase() ?? '').includes(q) ||
        (c.email?.toLowerCase() ?? '').includes(q) ||
        (c.role?.toLowerCase() ?? '').includes(q) ||
        (c.team?.toLowerCase() ?? '').includes(q)
    )
  }, [displayContacts, contactSearch])

  // ─── Send message handler ──────────────────────────────────────────────────
  const handleSend = useCallback(async (message: string) => {
    if (!message.trim() || isLoading) return

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: message,
      timestamp: new Date(),
    }
    setChatHistory((prev) => [...prev, userMsg])
    setInputValue('')
    setIsLoading(true)
    setActiveAgentId(AGENT_ID)

    try {
      const result = await callAIAgent(message, AGENT_ID, { session_id: sessionId })

      let parsed = result?.response?.result
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed)
        } catch {
          parsed = {}
        }
      }

      const newContacts = Array.isArray(parsed?.contacts) ? parsed.contacts : []
      const newMessages = Array.isArray(parsed?.messages) ? parsed.messages : []
      const newChannels = Array.isArray(parsed?.channels) ? parsed.channels : []
      const summary = parsed?.summary || result?.response?.message || 'Response received.'
      const responseType = parsed?.response_type || 'mixed'

      // Update global contact store (deduplicate by email)
      if (newContacts.length > 0) {
        setContacts((prev) => {
          const existingEmails = new Set(prev.map((c) => c.email))
          const unique = newContacts.filter((c: Contact) => c.email && !existingEmails.has(c.email))
          return [...prev, ...unique]
        })
      }

      // Update global channel store (deduplicate by name)
      if (newChannels.length > 0) {
        setChannels((prev) => {
          const existingNames = new Set(prev.map((ch) => ch.name))
          const unique = newChannels.filter((ch: Channel) => ch.name && !existingNames.has(ch.name))
          return [...prev, ...unique]
        })
      }

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: summary,
        timestamp: new Date(),
        contacts: newContacts.length > 0 ? newContacts : undefined,
        messages: newMessages.length > 0 ? newMessages : undefined,
        channels: newChannels.length > 0 ? newChannels : undefined,
        responseType,
      }
      setChatHistory((prev) => [...prev, assistantMsg])
    } catch {
      const errorMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Something went wrong while contacting Teams. Please try again.',
        timestamp: new Date(),
      }
      setChatHistory((prev) => [...prev, errorMsg])
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [isLoading, sessionId])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend(inputValue)
      }
    },
    [handleSend, inputValue]
  )

  // ─── Quick actions ─────────────────────────────────────────────────────────
  const quickActions = [
    { label: 'Show my contacts', icon: <BsPeople className="w-3.5 h-3.5" /> },
    { label: 'List channels', icon: <BsHash className="w-3.5 h-3.5" /> },
    { label: 'Recent messages', icon: <BsChatLeftText className="w-3.5 h-3.5" /> },
  ]

  // ─── Nav items ─────────────────────────────────────────────────────────────
  const navItems = [
    { id: 'chat' as const, label: 'Chat', icon: <BsChatDots className="w-5 h-5" /> },
    { id: 'contacts' as const, label: 'Contacts', icon: <BsPeople className="w-5 h-5" /> },
    { id: 'channels' as const, label: 'Channels', icon: <BsHash className="w-5 h-5" /> },
  ]

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {/* ─── Sidebar ───────────────────────────────────────────────────────── */}
      <aside className="w-[72px] bg-card border-r border-border flex flex-col items-center py-5 flex-shrink-0">
        {/* Logo */}
        <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center mb-8">
          <BsLightning className="w-5 h-5 text-accent-foreground" />
        </div>

        {/* Nav */}
        <nav className="flex-1 flex flex-col items-center gap-2">
          {navItems.map((item) => {
            const isActive = activeView === item.id
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-200 relative group ${isActive ? 'bg-accent text-accent-foreground shadow-md shadow-accent/20' : 'text-muted-foreground hover:text-foreground hover:bg-secondary'}`}
                title={item.label}
              >
                {item.icon}
                {/* Tooltip */}
                <span className="absolute left-full ml-3 px-2.5 py-1 bg-popover text-popover-foreground border border-border rounded-lg text-xs font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-200 z-50">
                  {item.label}
                </span>
              </button>
            )
          })}
        </nav>

        {/* Sample data toggle */}
        <div className="mt-auto flex flex-col items-center gap-1.5">
          <button
            onClick={() => setSampleMode(!sampleMode)}
            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-200 relative group ${sampleMode ? 'bg-accent/20 text-accent' : 'text-muted-foreground hover:text-foreground hover:bg-secondary'}`}
            title={sampleMode ? 'Sample Data: ON' : 'Sample Data: OFF'}
          >
            <BsInfoCircle className="w-5 h-5" />
            <span className="absolute left-full ml-3 px-2.5 py-1 bg-popover text-popover-foreground border border-border rounded-lg text-xs font-medium whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-200 z-50">
              {sampleMode ? 'Sample: ON' : 'Sample: OFF'}
            </span>
          </button>
          <div className={`w-2 h-2 rounded-full transition-colors duration-200 ${sampleMode ? 'bg-accent' : 'bg-muted'}`} />
        </div>
      </aside>

      {/* ─── Main Content ──────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* ─── Header ────────────────────────────────────────────────────── */}
        <header className="h-16 border-b border-border flex items-center justify-between px-6 flex-shrink-0 bg-card/50">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold font-serif text-foreground tracking-wide">Teams Connect Hub</h1>
            <span className="text-xs text-muted-foreground font-mono hidden sm:inline">
              {activeView === 'chat' ? '/ Chat' : activeView === 'contacts' ? '/ Contacts' : '/ Channels'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {/* Sample toggle label in header */}
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <span className="text-xs text-muted-foreground">Sample Data</span>
              <button
                onClick={() => setSampleMode(!sampleMode)}
                className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${sampleMode ? 'bg-accent' : 'bg-muted'}`}
              >
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-foreground transition-transform duration-200 ${sampleMode ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
              </button>
            </label>
            {/* Status indicator */}
            <div className="flex items-center gap-2 pl-3 border-l border-border">
              <div className={`w-2 h-2 rounded-full ${activeAgentId ? 'bg-accent animate-pulse' : 'bg-green-500'}`} />
              <span className="text-xs text-muted-foreground">
                {activeAgentId ? 'Processing...' : 'Ready'}
              </span>
            </div>
          </div>
        </header>

        {/* ─── View: Chat ────────────────────────────────────────────────── */}
        {activeView === 'chat' && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Chat messages area */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {displayChat.length === 0 && !isLoading ? (
                <div className="flex flex-col items-center justify-center h-full">
                  <div className="w-20 h-20 rounded-2xl bg-accent/10 flex items-center justify-center mb-6">
                    <HiOutlineSparkles className="w-10 h-10 text-accent" />
                  </div>
                  <h2 className="text-2xl font-bold font-serif text-foreground mb-2">Teams Connect Hub</h2>
                  <p className="text-sm text-muted-foreground mb-8 max-w-md text-center leading-relaxed">
                    Connect with your Microsoft Teams workspace. Ask about your contacts, browse channels, or search through recent messages.
                  </p>
                  <div className="flex flex-wrap gap-3 justify-center">
                    {quickActions.map((action) => (
                      <button
                        key={action.label}
                        onClick={() => handleSend(action.label)}
                        className="flex items-center gap-2 px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm text-foreground transition-all duration-200 hover:border-accent/40 hover:bg-secondary/80"
                      >
                        {action.icon}
                        {action.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto">
                  {displayChat.map((msg) => (
                    <ChatBubble key={msg.id} msg={msg} />
                  ))}
                  {isLoading && <LoadingSkeleton />}
                  <div ref={chatEndRef} />
                </div>
              )}
            </div>

            {/* Input bar */}
            <div className="border-t border-border px-6 py-4 bg-card/30 flex-shrink-0">
              <div className="max-w-3xl mx-auto flex gap-3">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about your contacts or messages..."
                  disabled={isLoading || sampleMode}
                  className="flex-1 bg-input border border-border text-foreground placeholder:text-muted-foreground rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-200 disabled:opacity-50"
                />
                <button
                  onClick={() => handleSend(inputValue)}
                  disabled={isLoading || !inputValue.trim() || sampleMode}
                  className="px-5 py-3 bg-accent text-accent-foreground rounded-xl text-sm font-medium transition-all duration-200 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 flex-shrink-0"
                >
                  {isLoading ? (
                    <BsArrowClockwise className="w-4 h-4 animate-spin" />
                  ) : (
                    <BsSend className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">Ask Teams</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─── View: Contacts ────────────────────────────────────────────── */}
        {activeView === 'contacts' && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Toolbar */}
            <div className="flex items-center gap-3 px-6 py-4 border-b border-border flex-shrink-0">
              <div className="flex-1 relative">
                <BsPeople className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  placeholder="Search contacts by name, role, email, or team..."
                  className="w-full bg-input border border-border text-foreground placeholder:text-muted-foreground rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-200"
                />
              </div>
              <button
                onClick={() => {
                  if (!sampleMode) {
                    handleSend('List all my contacts')
                    setActiveView('chat')
                  }
                }}
                disabled={isLoading || sampleMode}
                className="px-4 py-2.5 bg-accent text-accent-foreground rounded-xl text-sm font-medium transition-all duration-200 hover:brightness-110 disabled:opacity-40 flex items-center gap-2 flex-shrink-0"
              >
                <BsArrowClockwise className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>

            {/* Contact grid */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {filteredContacts.length > 0 ? (
                <div>
                  <p className="text-xs text-muted-foreground mb-4">
                    {filteredContacts.length} contact{filteredContacts.length !== 1 ? 's' : ''} found
                    {contactSearch.trim() ? ` matching "${contactSearch}"` : ''}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredContacts.map((c, i) => (
                      <ContactCard key={c.email || i} contact={c} />
                    ))}
                  </div>
                </div>
              ) : contactSearch.trim() ? (
                <EmptyState
                  icon={<BsPeople className="w-7 h-7 text-muted-foreground" />}
                  title="No matches found"
                  description={`No contacts match "${contactSearch}". Try a different search term.`}
                />
              ) : (
                <EmptyState
                  icon={<BsPeople className="w-7 h-7 text-muted-foreground" />}
                  title="No contacts loaded yet"
                  description="Use the chat to fetch your Teams contacts. Ask something like 'Show my contacts' to get started."
                  actionLabel="Go to Chat"
                  onAction={() => setActiveView('chat')}
                />
              )}
            </div>
          </div>
        )}

        {/* ─── View: Channels ────────────────────────────────────────────── */}
        {activeView === 'channels' && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Toolbar */}
            <div className="flex items-center gap-3 px-6 py-4 border-b border-border flex-shrink-0">
              <h2 className="text-sm font-semibold font-serif text-foreground flex-1">
                Channels & Chats
                {displayChannels.length > 0 && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground font-sans">
                    ({displayChannels.length})
                  </span>
                )}
              </h2>
              <button
                onClick={() => {
                  if (!sampleMode) {
                    handleSend('List all my channels')
                    setActiveView('chat')
                  }
                }}
                disabled={isLoading || sampleMode}
                className="px-4 py-2.5 bg-accent text-accent-foreground rounded-xl text-sm font-medium transition-all duration-200 hover:brightness-110 disabled:opacity-40 flex items-center gap-2 flex-shrink-0"
              >
                <BsArrowClockwise className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>

            {/* Channel list */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {displayChannels.length > 0 ? (
                <div className="space-y-3 max-w-2xl">
                  {displayChannels.map((ch, i) => (
                    <ChannelRow key={ch.name || i} channel={ch} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<BsHash className="w-7 h-7 text-muted-foreground" />}
                  title="No channels loaded yet"
                  description="Use the chat to list your Teams channels. Ask something like 'List channels' to get started."
                  actionLabel="Go to Chat"
                  onAction={() => setActiveView('chat')}
                />
              )}
            </div>
          </div>
        )}
      </main>

      {/* ─── Agent Info Panel (bottom-right overlay) ──────────────────────── */}
      <div className="fixed bottom-20 right-5 z-40">
        <details className="group">
          <summary className="flex items-center gap-2 px-3 py-2 bg-card border border-border rounded-lg cursor-pointer select-none text-xs text-muted-foreground transition-all duration-200 hover:border-accent/40 list-none">
            <div className={`w-2 h-2 rounded-full ${activeAgentId ? 'bg-accent animate-pulse' : 'bg-green-500'}`} />
            <span>Agent Status</span>
          </summary>
          <div className="mt-2 p-4 bg-card border border-border rounded-xl shadow-xl shadow-black/20 w-72">
            <h4 className="text-xs font-semibold text-foreground mb-3 font-serif uppercase tracking-wider">Connected Agents</h4>
            <div className="space-y-2.5">
              {/* Teams Coordinator */}
              <div className="flex items-center gap-3">
                <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${activeAgentId === AGENT_ID ? 'bg-accent animate-pulse' : 'bg-green-500'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground">Teams Coordinator</p>
                  <p className="text-[10px] text-muted-foreground font-mono truncate">{AGENT_ID}</p>
                </div>
                <span className={`text-[10px] px-1.5 py-0.5 rounded ${activeAgentId === AGENT_ID ? 'bg-accent/20 text-accent' : 'bg-muted text-muted-foreground'}`}>
                  {activeAgentId === AGENT_ID ? 'Active' : 'Idle'}
                </span>
              </div>
              {/* Sub-agents info */}
              <div className="pt-2 border-t border-border">
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  The coordinator routes requests to specialized sub-agents: Contacts Agent and Messages Agent.
                </p>
              </div>
            </div>
          </div>
        </details>
      </div>
    </div>
  )
}
