export type ValorJson =
  | string
  | number
  | boolean
  | null
  | readonly ValorJson[]
  | Readonly<{ [chave: string]: ValorJson }>;
