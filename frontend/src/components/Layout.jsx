import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import {
  IconeBudgets,
  IconeCategories,
  IconeDeconnexion,
  IconeDepenses,
  IconeFermer,
  IconeMenu,
  IconeProfil,
  IconeTableau,
} from './Icones'

// Liens de la sidebar
const LIENS = [
  { to: '/', label: 'Tableau de bord', Icone: IconeTableau },
  { to: '/depenses', label: 'Dépenses', Icone: IconeDepenses },
  { to: '/categories', label: 'Catégories', Icone: IconeCategories },
  { to: '/budgets', label: 'Budgets', Icone: IconeBudgets },
  { to: '/profil', label: 'Profil', Icone: IconeProfil },
]

function Sidebar({ ouverte, fermer }) {
  return (
    <>
      {/* Fond sombre derrière la sidebar sur mobile (clic = fermer) */}
      {ouverte && (
        <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={fermer} aria-hidden="true" />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-100 transition-transform duration-200
          lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${ouverte ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <span className="text-lg font-bold">
            💰 Mes<span className="text-emerald-400">Dépenses</span>
          </span>
          <button
            onClick={fermer}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
            aria-label="Fermer le menu"
          >
            <IconeFermer />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {LIENS.map(({ to, label, Icone }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'} // "/" n'est actif que sur la page d'accueil exacte
              onClick={fermer} // ferme le menu après un clic sur mobile
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icone />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  )
}

function Header({ ouvrirMenu }) {
  const { user, logout } = useAuth()

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">
      <button
        onClick={ouvrirMenu}
        className="rounded p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label="Ouvrir le menu"
      >
        <IconeMenu />
      </button>

      <div className="ml-auto flex items-center gap-3">
        {/* Initiale de l'utilisateur dans un rond */}
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-700">
          {user?.username?.[0]?.toUpperCase()}
        </div>
        <span className="hidden text-sm font-medium sm:inline">{user?.username}</span>
        <button
          onClick={() => logout()}
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-red-50 hover:text-red-600"
        >
          <IconeDeconnexion />
          <span className="hidden sm:inline">Déconnexion</span>
        </button>
      </div>
    </header>
  )
}

/** Mise en page des pages connectées : sidebar + header + contenu de la page. */
export default function Layout() {
  const [menuOuvert, setMenuOuvert] = useState(false)

  return (
    <div className="flex min-h-screen">
      <Sidebar ouverte={menuOuvert} fermer={() => setMenuOuvert(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header ouvrirMenu={() => setMenuOuvert(true)} />
        <main className="flex-1 p-4 lg:p-8">
          <Outlet /> {/* la page courante s'affiche ici */}
        </main>
      </div>
    </div>
  )
}
