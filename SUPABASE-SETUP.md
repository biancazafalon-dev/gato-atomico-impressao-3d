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

## Catálogo público e pedidos de orçamento

A página inicial (`index.html`) e o atalho `catalogo.html` são páginas abertas, sem login para consumidores. O login e a área de gestão ficam em `oficina.html`. Na área **Produtos** da oficina, use **Publicar** para escolher quais itens entram no catálogo; a tabela pública recebe somente nome, impressora e materiais/cores. Custos internos, margem e lucro permanecem em `app_data` e não são enviados à tabela pública. Para retirar um item, clique **Publicado**.

### Preparar a tabela pública

No SQL Editor do Supabase, execute `supabase-catalog-schema.sql` (execute novamente se já tiver rodado a versão anterior, para atualizar as políticas de leitura pública). O script cria o bucket público `catalog-product-images`, com uploads restritos à conta da loja. As políticas deixam visitantes lerem somente itens publicados e permitem que a conta autenticada publique ou remova apenas os próprios produtos e fotos.

### Configurar o e-mail dos pedidos

O formulário chama a Edge Function `quote-request`; ela usa o Resend para encaminhar os pedidos a `beancamacedo@gmail.com`. Nome, telefone/WhatsApp, produto e quantidade são obrigatórios; o e-mail é opcional. O cliente pode digitar qualquer produto e anexar uma imagem JPG, PNG ou WebP de até 4 MB. A chave do Resend fica nos segredos da Edge Function, nunca no JavaScript público.

1. No [Resend](https://resend.com/), adicione `gatoatomico.online` em **Domains**. Copie para o painel DNS do registrador do domínio os registros que o Resend mostrar e aguarde o status **Verified**. Consulte [Envio de e-mails do Supabase](https://supabase.com/docs/guides/functions/examples/send-emails).
2. Crie uma API key no Resend. No Supabase, abra **Edge Functions → Secrets** e configure `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (`Gato Atômico <orcamento@gatoatomico.online>`), `QUOTE_TO_EMAIL` (`beancamacedo@gmail.com`) e `SITE_ORIGINS` (`https://gato-atomico-impressao-3d.vercel.app`). Não coloque a chave do Resend no GitHub, neste repositório ou no navegador.
3. Instale/abra o Supabase CLI e, na pasta do projeto, vincule o projeto com `supabase link --project-ref ltsthqnbngjhwmamtvup`.
4. Publique a função com `supabase functions deploy quote-request`. A configuração `supabase/config.toml` libera chamadas sem login para consumidores; a função valida a origem do site, limita os campos e tem um campo honeypot contra bots simples.
5. Publique as alterações estáticas pelo GitHub. O link **Catálogo público** abre `catalogo.html`; publique alguns produtos na área autenticada para preencher a página.

O remetente definido em `RESEND_FROM_EMAIL` precisa pertencer a um domínio verificado no Resend. O endereço da loja recebe os pedidos; o e-mail informado pelo cliente é usado como endereço de resposta.
