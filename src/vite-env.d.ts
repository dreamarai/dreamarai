/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REVENUECAT_PUBLIC_API_KEY: string
  readonly VITE_BUILD_TIME?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
