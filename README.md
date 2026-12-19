# Gato Atômico — Impressão 3D

Painel estático para calcular custos de impressão 3D e acompanhar filamentos e produtos.

## Abrir localmente

Abra `index.html` no navegador. O projeto não exige instalação nem etapa de build.

## Publicar com Vercel conectado ao GitHub

1. Envie os arquivos deste projeto para a branch `main` de um repositório GitHub.
2. No Vercel, crie um projeto e conecte sua conta GitHub.
3. Importe o repositório `gato-atomico-impressao-3d` e publique como site estático. Não há comando de build.
4. Depois disso, cada `push` para a branch conectada inicia um novo deploy no Vercel.

O Vercel hospeda o site; o GitHub mantém o código. Para instruções sobre a alternativa GitHub Pages, consulte o workflow em `.github/workflows/pages.yml`.

## Dados e privacidade

O site não tem backend nem autenticação. Produtos, filamentos e configurações ficam no `localStorage` do navegador e não são sincronizados entre dispositivos. O logo do site está em `gato-atomico-logo-transparente.png`.
