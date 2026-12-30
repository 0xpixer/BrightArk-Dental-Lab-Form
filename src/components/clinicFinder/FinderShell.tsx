import Link from 'next/link'
import { ChevronRight } from 'lucide'
import { Icon } from './Icon'
import { FINDER_PATH } from '@/lib/clinicLocator/finder'

export const WEBSITE_URL = 'https://www.thebrightark.com'

/** Public page frame: BrightArk header back to the website, content, small footer. */
export function FinderShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href={WEBSITE_URL} className="flex items-center" aria-label="BrightArk home"><img src="/Logo-SVG.svg" alt="BrightArk" className="h-8 w-auto" /></a>
          <nav className="flex items-center gap-5 text-sm">
            <Link href={FINDER_PATH} className="font-medium text-text">Find a clinic</Link>
            <a href={WEBSITE_URL} className="hidden text-text-muted hover:text-text sm:inline">thebrightark.com</a>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">{children}</main>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-text-muted sm:flex-row sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} BrightArk. Clinics listed here are independent dental practices that work with BrightArk.</p>
          <p>Your location is used only in your browser to sort clinics and is never stored.</p>
        </div>
      </footer>
    </div>
  )
}

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm text-text-muted">
      {items.map((item, index) => (
        <span key={index} className="inline-flex items-center gap-1">
          {index > 0 && <Icon node={ChevronRight} className="h-3.5 w-3.5" />}
          {item.href ? <Link href={item.href} className="hover:text-text hover:underline">{item.label}</Link> : <span className="text-text">{item.label}</span>}
        </span>
      ))}
    </nav>
  )
}

/** Country and city links under the finder, for browsing and for search engines. */
export function BrowseLinks({ countries }: { countries: { slug: string; name: string; clinics: unknown[]; cities: { slug: string; name: string; clinics: unknown[] }[] }[] }) {
  if (!countries.length) return null
  return (
    <section className="mt-14 border-t border-border pt-8">
      <h2 className="text-lg font-semibold">Browse clinics by location</h2>
      <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {countries.map((country) => (
          <div key={country.slug}>
            <Link href={`${FINDER_PATH}/${country.slug}`} className="font-medium hover:underline">{country.name} <span className="text-text-muted">({country.clinics.length})</span></Link>
            <ul className="mt-2 space-y-1 text-sm">
              {country.cities.map((city) => <li key={city.slug}><Link href={`${FINDER_PATH}/${country.slug}/${city.slug}`} className="text-text-muted hover:text-text hover:underline">{city.name} ({city.clinics.length})</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

export function FinderHero({ title = 'Find a BrightArk clinic', subtitle = 'Dental clinics that offer BrightArk clear aligners and treatments. Search your area or use your location to see the nearest ones.' }: { title?: string; subtitle?: string }) {
  return (
    <div className="mb-6 max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 text-base text-text-muted sm:text-lg">{subtitle}</p>
    </div>
  )
}
