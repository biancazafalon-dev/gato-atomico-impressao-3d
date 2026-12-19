# Ativar login e banco de dados

O app continua funcionando localmente sem configuração. Para login e sincronização entre dispositivos, conecte um projeto Supabase.

## 1. Criar projeto Supabase

Crie um projeto no [Supabase](https://supabase.com/dashboard). No painel, copie o **Project URL** e a **Publishable key** (ou a chave pública legada `anon`). Essas informações são usadas pelo navegador e não são senhas administrativas.

## 2. Criar as tabelas e proteger os dados

No painel do Supabase, abra **SQL Editor → New query**, cole o conteúdo de `supabase-schema.sql` e execute. A tabela armazena as configurações, os filamentos e os produtos num registro por conta. As políticas RLS restringem leitura e gravação ao usuário autenticado dono daquele registro.

## 3. Configurar o site

Copie `supabase-config.example.js` para `supabase-config.js` e preencha os dados:

```js
window.SUPABASE_CONFIG = {
  url: 'https://seu-projeto.supabase.co',
  anonKey: 'sua_publishable_key'
};
```

O arquivo contém somente valores públicos de cliente, por isso precisa acompanhar o site publicado. **Nunca use `service_role`, secret key, senha do banco ou token administrativo nesse arquivo.**

## 4. Configurar autenticação e deploy

Em **Authentication → URL Configuration**, adicione o endereço do site publicado na Vercel em **Site URL** e **Redirect URLs**. Em **Authentication → Providers → Email**, habilite e-mail/senha. Para facilitar os primeiros testes, a confirmação de e-mail pode permanecer ativa; contas precisarão clicar no link recebido antes do login.

Adicione `supabase-config.js` ao GitHub e envie os arquivos do projeto. O Vercel publicará o login no próximo deploy. Crie uma conta na tela do site informando nome, e-mail e senha; confirme o e-mail se solicitado e entre. O nome é salvo no perfil de autenticação do Supabase. No site, o usuário pode abrir **Perfil** para atualizar o nome; o avatar exibe as iniciais automaticamente e não pode ser personalizado.

## Dados que já estavam neste navegador

No primeiro login, se ainda não existir registro na nuvem, o app oferece copiar filamentos e produtos salvos neste navegador para a conta. A cópia local continua disponível como backup. Configurações, estoque e produtos novos são sincronizados com a nuvem ao salvar.

## Limite importante

Esta aplicação usa uma página HTML estática e um registro JSON por usuário no Supabase. RLS mantém cada registro isolado por conta. O repositório público contém o código do app, não os registros do banco.
