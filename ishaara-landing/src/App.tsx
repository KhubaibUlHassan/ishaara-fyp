import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Camera,
  Check,
  ChevronDown,
  MonitorSmartphone,
  Globe,
  Hand,
  MessageSquareText,
  Mic,
  Settings2,
  Shield,
  Sparkles,
  Users,
  Waves,
} from 'lucide-react'

const navLinks = [
  { label: 'Product', href: '#product' },
  { label: 'Solutions', href: '#solutions' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Team', href: '#team' },
]

const useCases = ['Customer Support', 'Education', 'Healthcare', 'Public Services', 'Workplaces', 'Events']

const features = [
  {
    id: 'translate',
    icon: MessageSquareText,
    label: 'Real-time translation',
    title: 'Turn sign language into clear text and speech.',
    description:
      'ISHAARA reads sign gestures through the camera and delivers instant, readable output your teams and customers can act on in the moment.',
    points: ['Live sign-to-text captions', 'Natural speech output', 'Low-latency recognition'],
  },
  {
    id: 'extension',
    icon: MonitorSmartphone,
    label: 'Browser extension',
    title: 'Bring ISHAARA into the tools you already use.',
    description:
      'Run ISHAARA as a lightweight browser extension so accessible communication is available across meetings, web apps, and everyday workflows.',
    points: ['Works where your team works', 'One-click access', 'Built for daily use'],
  },
  {
    id: 'training',
    icon: Sparkles,
    label: 'Custom sign training',
    title: 'Teach ISHAARA the signs that matter to you.',
    description:
      'Create and refine custom sign sets through the Admin Portal so the product speaks the language of your organization, community, or brand.',
    points: ['Custom sign libraries', 'Workspace management', 'Continuous improvement'],
  },
]

const plans = [
  {
    name: 'Starter',
    price: '$29',
    period: '/month',
    description: 'For individuals and small teams getting started with accessible communication.',
    features: ['Real-time sign-to-text', 'Speech output', 'Web app access', 'Email support'],
    cta: 'Start with Starter',
    featured: false,
  },
  {
    name: 'Growth',
    price: '$99',
    period: '/month',
    description: 'For growing teams that need ISHAARA across their daily workflows.',
    features: [
      'Everything in Starter',
      'Browser extension',
      'Custom sign training',
      'Team workspace',
      'Priority support',
    ],
    cta: 'Choose Growth',
    featured: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'For organizations that need scale, control, and dedicated onboarding.',
    features: [
      'Everything in Growth',
      'Admin portal & roles',
      'Dedicated onboarding',
      'Custom integrations',
      'SLA & success partner',
    ],
    cta: 'Talk to Sales',
    featured: false,
  },
]

const team = [
  {
    name: 'Khubaib Ul Hassan',
    role: 'Co-Founder & Product Lead',
    initials: 'KH',
    bio: 'Shapes the product vision and experience, turning sign language intelligence into a simple, human product.',
  },
  {
    name: 'Hassaan Abdullah Kayani',
    role: 'Co-Founder & Engineering Lead',
    initials: 'HK',
    bio: 'Builds the core technology behind ISHAARA, focused on fast, reliable, real-time recognition.',
  },
]

function App() {
  const [activeFeature, setActiveFeature] = useState(0)
  const [submitted, setSubmitted] = useState(false)

  const current = features[activeFeature]

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitted(true)
  }

  return (
    <div className="min-h-screen bg-[#F4F6F5] text-[#111C18]">
      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-[#D7E2DC]/70 bg-[#F4F6F5]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <a href="#" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
              <Hand className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-[#111C18]">ISHAARA</span>
          </a>

          <nav className="hidden items-center gap-8 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm font-medium text-[#5E6E68] transition-colors hover:text-[#111C18]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <a
            href="#contact"
            className="inline-flex items-center gap-2 rounded-full bg-[#111C18] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
          >
            Get a demo
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 right-0 h-[520px] w-[520px] rounded-full bg-[#10B981]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-0 h-[420px] w-[420px] rounded-full bg-[#0F766E]/10 blur-3xl" />

        <div className="mx-auto grid max-w-7xl gap-14 px-6 pb-20 pt-16 lg:grid-cols-2 lg:items-center lg:pb-28 lg:pt-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#D7E2DC] bg-white/70 px-4 py-1.5 text-xs font-semibold tracking-[0.18em] text-[#0F766E] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              Sign language, understood
            </p>

            <h1 className="font-display mt-6 text-5xl leading-[1.02] font-bold tracking-tight text-[#111C18] sm:text-6xl lg:text-7xl">
              Make every
              <span className="text-[#0F766E]"> sign </span>
              part of the conversation.
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#5E6E68]">
              ISHAARA is the SaaS platform that turns sign language into real-time text and speech—so your
              products, teams, and spaces can communicate with everyone.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <a
                href="#contact"
                className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#0F766E]/20 transition hover:bg-[#0B615B]"
              >
                <MonitorSmartphone className="h-4 w-4" />
                Install Extension
              </a>
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-full border border-[#C8D6CF] bg-transparent px-7 py-3.5 text-sm font-semibold text-[#111C18] transition hover:border-[#0F766E] hover:text-[#0F766E]"
              >
                Explore Plans
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-12 flex gap-10 border-t border-[#D7E2DC] pt-8">
              <div>
                <p className="font-display text-3xl font-bold text-[#111C18]">
                  &lt;1s<span className="text-[#10B981]">.</span>
                </p>
                <p className="mt-1 text-sm text-[#5E6E68]">Real-time response</p>
              </div>
              <div>
                <p className="font-display text-3xl font-bold text-[#111C18]">
                  2-in-1<span className="text-[#10B981]">.</span>
                </p>
                <p className="mt-1 text-sm text-[#5E6E68]">Text &amp; speech output</p>
              </div>
              <div>
                <p className="font-display text-3xl font-bold text-[#111C18]">
                  100%<span className="text-[#10B981]">.</span>
                </p>
                <p className="mt-1 text-sm text-[#5E6E68]">Built for accessibility</p>
              </div>
            </div>
          </div>

          {/* Hero visual */}
          <div className="relative">
            <div className="rounded-[2rem] border border-[#D7E2DC] bg-[#E8EEEA] p-4 shadow-2xl shadow-[#111C18]/5">
              <div className="rounded-[1.4rem] bg-[#111C18] p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E]">
                      <Hand className="h-4 w-4 text-white" />
                    </div>
                    <span className="font-display text-sm font-semibold text-white">ISHAARA Live</span>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-[#A7F3D0]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10B981]" />
                    Translating
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-5 gap-3">
                  <div className="col-span-3 flex aspect-[4/3] items-end justify-center rounded-2xl bg-gradient-to-b from-[#1F2E29] to-[#162320] p-6">
                    <div className="flex items-end gap-3">
                      <div className="h-16 w-10 rounded-full bg-[#0F766E]/40" />
                      <div className="h-24 w-10 rounded-full bg-[#10B981]/50" />
                      <div className="h-20 w-10 rounded-full bg-[#0F766E]/40" />
                      <div className="h-14 w-10 rounded-full bg-[#10B981]/30" />
                      <div className="h-18 w-10 rounded-full bg-[#0F766E]/40" />
                    </div>
                  </div>
                  <div className="col-span-2 flex flex-col justify-between rounded-2xl bg-[#1A2824] p-4">
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.16em] text-[#7FA89D] uppercase">Detected</p>
                      <p className="font-display mt-3 text-3xl font-bold text-white">Hello</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#7FA89D]">Confidence</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full w-[96%] rounded-full bg-[#10B981]" />
                      </div>
                      <p className="mt-1.5 font-display text-sm font-semibold text-[#A7F3D0]">96%</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl bg-[#1A2824] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-[#7FA89D] uppercase">Live output</p>
                    <div className="flex items-center gap-1.5 text-[10px] text-[#A7F3D0]">
                      <Mic className="h-3 w-3" />
                      Voice on
                    </div>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#D7E7E1]">
                    “Hello, how can I help you today?”
                  </p>
                </div>
              </div>
            </div>

            <div className="absolute -left-6 -bottom-6 hidden rounded-2xl border border-[#D7E2DC] bg-white p-4 shadow-xl shadow-[#111C18]/5 sm:block">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F7F1] text-[#0F766E]">
                  <Waves className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#111C18]">Speech enabled</p>
                  <p className="text-xs text-[#5E6E68]">Natural voice output</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Use-case strip */}
      <section id="solutions" className="border-y border-[#D7E2DC] bg-[#EDF2EF]">
        <div className="mx-auto max-w-7xl px-6 py-10">
          <p className="mb-6 text-center text-xs font-semibold tracking-[0.2em] text-[#5E6E68] uppercase">
            Built for the places people connect
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {useCases.map((item) => (
              <span key={item} className="font-display text-base font-medium text-[#6B7C76]">
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Product / Accordion */}
      <section id="product" className="mx-auto max-w-7xl px-6 py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#0F766E] uppercase">The product</p>
          <h2 className="font-display mt-4 text-4xl font-bold tracking-tight text-[#111C18] sm:text-5xl">
            One platform. <span className="text-[#5E6E68]">Every conversation.</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-[#5E6E68]">
            From real-time translation to custom sign training, ISHAARA gives you everything you need to make
            communication accessible.
          </p>
        </div>

        <div className="mt-14 grid gap-10 lg:grid-cols-2 lg:items-start">
          <div className="divide-y divide-[#D7E2DC] border-y border-[#D7E2DC]">
            {features.map((feature, index) => {
              const Icon = feature.icon
              const open = activeFeature === index
              return (
                <div key={feature.id}>
                  <button
                    type="button"
                    onClick={() => setActiveFeature(index)}
                    className="flex w-full items-center justify-between gap-4 py-6 text-left"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                          open ? 'bg-[#0F766E] text-white' : 'bg-[#E8EEEA] text-[#5E6E68]'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className={`font-display text-xl font-semibold ${
                          open ? 'text-[#111C18]' : 'text-[#6B7C76]'
                        }`}
                      >
                        {feature.label}
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-5 w-5 text-[#5E6E68] transition-transform ${open ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {open && (
                    <div className="pb-7 pl-[60px]">
                      <p className="text-base leading-relaxed text-[#5E6E68]">{feature.description}</p>
                      <ul className="mt-4 space-y-2.5">
                        {feature.points.map((point) => (
                          <li key={point} className="flex items-center gap-2.5 text-sm text-[#3F4F49]">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D9EFE7] text-[#0F766E]">
                              <Check className="h-3 w-3" />
                            </span>
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="rounded-[2rem] border border-[#D7E2DC] bg-[#E8EEEA] p-8 lg:sticky lg:top-28">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                <current.icon className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold tracking-[0.16em] text-[#0F766E] uppercase">{current.label}</p>
            </div>
            <h3 className="font-display mt-6 text-3xl font-bold leading-tight tracking-tight text-[#111C18]">
              {current.title}
            </h3>
            <p className="mt-4 text-base leading-relaxed text-[#5E6E68]">{current.description}</p>

            <div className="mt-8 rounded-2xl bg-[#111C18] p-6">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium tracking-[0.14em] text-[#8FA9A0] uppercase">
                  ISHAARA workspace
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 px-2.5 py-1 text-[10px] font-medium text-[#A7F3D0]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Active
                </span>
              </div>
              <div className="mt-6 space-y-3">
                {current.points.map((point, i) => (
                  <div key={point} className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F766E]/30 font-display text-xs font-semibold text-[#A7F3D0]">
                      0{i + 1}
                    </span>
                    <span className="text-sm text-[#DCEAE5]">{point}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Admin / Feature block */}
      <section className="border-y border-[#D7E2DC] bg-[#EDF2EF]">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-24 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-[#0F766E] uppercase">Admin portal</p>
            <h2 className="font-display mt-4 text-4xl font-bold tracking-tight text-[#111C18] sm:text-5xl">
              Your signs. <span className="text-[#5E6E68]">Your workspace.</span>
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-[#5E6E68]">
              Manage your organization from a powerful admin portal. Train custom signs, organize workspaces, and
              shape how ISHAARA works for your team.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { icon: Sparkles, title: 'Custom sign training', text: 'Build sign sets unique to your needs.' },
                { icon: Users, title: 'Workspace management', text: 'Organize teams and access with ease.' },
                { icon: Settings2, title: 'Simple controls', text: 'Configure ISHAARA without complexity.' },
                { icon: Shield, title: 'Reliable & secure', text: 'Built with trust at the core.' },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div key={item.title} className="flex gap-3">
                    <div className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-[#D9EFE7] text-[#0F766E]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#111C18]">{item.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-[#5E6E68]">{item.text}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="rounded-[2rem] border border-[#D7E2DC] bg-white p-6 shadow-xl shadow-[#111C18]/5">
            <div className="flex items-center justify-between border-b border-[#E6ECE9] pb-4">
              <div>
                <p className="font-display text-base font-semibold text-[#111C18]">Sign Library</p>
                <p className="text-xs text-[#5E6E68]">Workspace: Main team</p>
              </div>
              <span className="rounded-full bg-[#E8F7F1] px-3 py-1 text-xs font-medium text-[#0F766E]">
                24 signs
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {[
                { name: 'Hello', samples: 48, status: 'Active' },
                { name: 'Thank you', samples: 36, status: 'Active' },
                { name: 'Yes', samples: 42, status: 'Active' },
                { name: 'Help', samples: 30, status: 'Active' },
                { name: 'Welcome', samples: 28, status: 'Active' },
              ].map((row) => (
                <div
                  key={row.name}
                  className="flex items-center justify-between rounded-xl bg-[#F7FAF9] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8EEEA] text-[#0F766E]">
                      <Camera className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#111C18]">{row.name}</p>
                      <p className="text-xs text-[#6B7C76]">{row.samples} samples</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#BFD3CA] bg-[#F7FAF9] px-4 py-3 text-sm font-medium text-[#0F766E] transition hover:bg-[#EEF6F3]"
            >
              <Sparkles className="h-4 w-4" />
              Train a new sign
            </button>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#0F766E] uppercase">Pricing</p>
          <h2 className="font-display mt-4 text-4xl font-bold tracking-tight text-[#111C18] sm:text-5xl">
            Simple plans for <span className="text-[#5E6E68]">every team.</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-[#5E6E68]">
            Choose the plan that fits your needs and start making communication accessible today.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-[1.75rem] border p-8 ${
                plan.featured
                  ? 'border-[#0F766E] bg-[#111C18] text-white shadow-2xl shadow-[#111C18]/15'
                  : 'border-[#D7E2DC] bg-[#F7FAF9]'
              }`}
            >
              {plan.featured && (
                <span className="absolute -top-3 left-8 rounded-full bg-[#10B981] px-3 py-1 text-[11px] font-semibold text-[#062E24]">
                  Most popular
                </span>
              )}
              <p className={`text-sm font-semibold ${plan.featured ? 'text-[#A7F3D0]' : 'text-[#0F766E]'}`}>
                {plan.name}
              </p>
              <div className="mt-4 flex items-end gap-1">
                <span className="font-display text-4xl font-bold tracking-tight">{plan.price}</span>
                {plan.period && (
                  <span className={`mb-1 text-sm ${plan.featured ? 'text-[#9FB7AE]' : 'text-[#5E6E68]'}`}>
                    {plan.period}
                  </span>
                )}
              </div>
              <p className={`mt-4 text-sm leading-relaxed ${plan.featured ? 'text-[#B9CDC6]' : 'text-[#5E6E68]'}`}>
                {plan.description}
              </p>

              <ul className="mt-8 flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <span
                      className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full ${
                        plan.featured ? 'bg-[#10B981]/20 text-[#6EE7B7]' : 'bg-[#D9EFE7] text-[#0F766E]'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </span>
                    <span className={plan.featured ? 'text-[#DCEAE5]' : 'text-[#3F4F49]'}>{feature}</span>
                  </li>
                ))}
              </ul>

              <a
                href="#contact"
                className={`mt-8 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition ${
                  plan.featured
                    ? 'bg-[#10B981] text-[#062E24] hover:bg-[#34D399]'
                    : 'border border-[#C8D6CF] bg-transparent text-[#111C18] hover:border-[#0F766E] hover:text-[#0F766E]'
                }`}
              >
                {plan.cta}
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Team */}
      <section id="team" className="border-y border-[#D7E2DC] bg-[#EDF2EF]">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#0F766E] uppercase">The team</p>
            <h2 className="font-display mt-4 text-4xl font-bold tracking-tight text-[#111C18] sm:text-5xl">
              The people behind <span className="text-[#5E6E68]">ISHAARA.</span>
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-[#5E6E68]">
              Built by a team passionate about making communication accessible for everyone.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {team.map((member) => (
              <div
                key={member.name}
                className="flex flex-col gap-6 rounded-[1.75rem] border border-[#D7E2DC] bg-[#F7FAF9] p-8 sm:flex-row sm:items-start"
              >
                <div className="flex h-20 w-20 flex-none items-center justify-center rounded-2xl bg-[#111C18] font-display text-2xl font-bold text-[#A7F3D0]">
                  {member.initials}
                </div>
                <div>
                  <p className="font-display text-2xl font-bold tracking-tight text-[#111C18]">{member.name}</p>
                  <p className="mt-1 text-sm font-medium text-[#0F766E]">{member.role}</p>
                  <p className="mt-4 text-base leading-relaxed text-[#5E6E68]">{member.bio}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact / CTA */}
      <section id="contact" className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid gap-10 rounded-[2rem] border border-[#D7E2DC] bg-[#E8EEEA] p-8 lg:grid-cols-2 lg:p-12">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-[#0F766E] uppercase">Get started</p>
            <h2 className="font-display mt-4 text-4xl font-bold tracking-tight text-[#111C18] sm:text-5xl">
              Let’s make communication <span className="text-[#5E6E68]">accessible.</span>
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-[#5E6E68]">
              See how ISHAARA can bring real-time sign language translation to your product, team, or space. Get in
              touch and we’ll show you around.
            </p>

            <div className="mt-10 space-y-5">
              {[
                { icon: Globe, text: 'Works across web apps and browsers' },
                { icon: Building2, text: 'Built for teams of any size' },
                { icon: MessageSquareText, text: 'Real-time text and speech output' },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div key={item.text} className="flex items-center gap-3 text-sm text-[#3F4F49]">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#0F766E]">
                      <Icon className="h-4 w-4" />
                    </div>
                    {item.text}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="rounded-[1.5rem] bg-white p-6 shadow-sm sm:p-8">
            {submitted ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#D9EFE7] text-[#0F766E]">
                  <Check className="h-7 w-7" />
                </div>
                <h3 className="font-display mt-5 text-2xl font-bold text-[#111C18]">Thanks for reaching out</h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#5E6E68]">
                  We’ve received your inquiry. Our team will get back to you soon to schedule a demo.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-6 text-sm font-medium text-[#0F766E] underline decoration-[#A7D7C9] underline-offset-4"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-[#111C18]">
                    Full name
                  </label>
                  <input
                    id="name"
                    name="name"
                    required
                    type="text"
                    placeholder="Your name"
                    className="mt-2 w-full rounded-xl border border-[#D7E2DC] bg-[#F7FAF9] px-4 py-3 text-sm text-[#111C18] placeholder:text-[#8A9A94] outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/10"
                  />
                </div>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-[#111C18]">
                    Work email
                  </label>
                  <input
                    id="email"
                    name="email"
                    required
                    type="email"
                    placeholder="you@company.com"
                    className="mt-2 w-full rounded-xl border border-[#D7E2DC] bg-[#F7FAF9] px-4 py-3 text-sm text-[#111C18] placeholder:text-[#8A9A94] outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/10"
                  />
                </div>
                <div>
                  <label htmlFor="company" className="block text-sm font-medium text-[#111C18]">
                    Company
                  </label>
                  <input
                    id="company"
                    name="company"
                    type="text"
                    placeholder="Your company name"
                    className="mt-2 w-full rounded-xl border border-[#D7E2DC] bg-[#F7FAF9] px-4 py-3 text-sm text-[#111C18] placeholder:text-[#8A9A94] outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/10"
                  />
                </div>
                <div>
                  <label htmlFor="message" className="block text-sm font-medium text-[#111C18]">
                    How can we help?
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    rows={4}
                    placeholder="Tell us about your use case..."
                    className="mt-2 w-full resize-none rounded-xl border border-[#D7E2DC] bg-[#F7FAF9] px-4 py-3 text-sm text-[#111C18] placeholder:text-[#8A9A94] outline-none transition focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/10"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#0B615B]"
                >
                  Request a demo
                  <ArrowRight className="h-4 w-4" />
                </button>
                <p className="text-center text-xs text-[#6B7C76]">
                  By submitting, you agree to be contacted about ISHAARA.
                </p>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#D7E2DC] bg-[#F4F6F5]">
        <div className="mx-auto max-w-7xl px-6 py-14">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-1">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                  <Hand className="h-5 w-5" />
                </div>
                <span className="font-display text-xl font-bold tracking-tight text-[#111C18]">ISHAARA</span>
              </div>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#5E6E68]">
                Sign language intelligence for every conversation. Making communication accessible, everywhere.
              </p>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#111C18]">Product</p>
              <ul className="mt-4 space-y-3">
                {['Real-time translation', 'Browser extension', 'Custom sign training', 'Admin portal'].map((item) => (
                  <li key={item}>
                    <a href="#product" className="text-sm text-[#5E6E68] transition hover:text-[#0F766E]">
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#111C18]">Company</p>
              <ul className="mt-4 space-y-3">
                {[
                  { label: 'Solutions', href: '#solutions' },
                  { label: 'Pricing', href: '#pricing' },
                  { label: 'Team', href: '#team' },
                  { label: 'Contact', href: '#contact' },
                ].map((item) => (
                  <li key={item.label}>
                    <a href={item.href} className="text-sm text-[#5E6E68] transition hover:text-[#0F766E]">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-sm font-semibold text-[#111C18]">Get ISHAARA</p>
              <p className="mt-4 text-sm leading-relaxed text-[#5E6E68]">
                Bring accessible communication to your team.
              </p>
              <a
                href="#contact"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#111C18] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
              >
                Request a demo
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#D7E2DC] pt-8 sm:flex-row sm:items-center">
            <p className="text-sm text-[#6B7C76]">© {new Date().getFullYear()} ISHAARA. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <span className="text-sm text-[#6B7C76]">Privacy</span>
              <span className="text-sm text-[#6B7C76]">Terms</span>
              <span className="text-sm text-[#6B7C76]">hello@ishaara.com</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
