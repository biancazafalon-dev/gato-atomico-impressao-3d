# Gato Atômico — Impressão 3D

Painel para calcular custos de impressão 3D e acompanhar filamentos e produtos. Pode funcionar localmente ou usar login e sincronização via Supabase.

## Abrir localmente

Abra `index.html` no navegador. O projeto não exige instalação nem etapa de build.

## Publicar com Vercel conectado ao GitHub

1. Envie os arquivos deste projeto para a branch `main` de um repositório GitHub.
2. No Vercel, crie um projeto e conecte sua conta GitHub.
3. Importe o repositório `gato-atomico-impressao-3d` e publique como site estático. Não há comando de build.
4. Depois disso, cada `push` para a branch conectada inicia um novo deploy no Vercel.

O Vercel hospeda o site; o GitHub mantém o código. Para instruções sobre a alternativa GitHub Pages, consulte o workflow em `.github/workflows/pages.yml`.

## Login e banco de dados

Para ativar login por e-mail/senha e salvar dados na nuvem, siga [SUPABASE-SETUP.md](SUPABASE-SETUP.md) e execute [supabase-schema.sql](supabase-schema.sql). Sem configuração, o app continua funcionando no modo local usando `localStorage`. O logo do site está em `gato-atomico-logo-transparente.png`.
