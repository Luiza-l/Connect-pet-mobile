# ConnectPet Mobile

Aplicativo Expo para descobrir animais, candidatar-se à adoção e falar com ONGs e protetores. Usa a mesma conta e o mesmo Supabase do ConnectPet web.

Nas mudanças de interface, use o site da pasta `../pets` como referência visual e adapte a tela correspondente para celular.

## Executar

```bash
npm ci
npm start
```

Escaneie o QR code com uma versão do Expo Go compatível com o SDK 57. Use `npm run web` para abrir a prévia no navegador. A exportação para Android, iOS e web é gerada por `npm run build`.

No Expo Snack, selecione o SDK 57 e use `App.tsx` como entrada. Importe `src/` e os recursos de marca em `assets/`. Declare as dependências de execução do `package.json`, incluindo Expo ImagePicker e Expo FileSystem para selecionar e enviar fotos.

## Fluxos do adotante

| Aba | O que oferece |
| --- | --- |
| Início | Smart Match, destaque do pet recém-chegado e guia de preparação para a adoção. |
| Explorar | Catálogo paginado, filtros combinados e detalhes com galeria, responsável, favoritos e compartilhamento. |
| Favoritos | Lista de animais salvos na conta. |
| Minhas adoções | Acompanhamento do dossiê e mensagens da candidatura. |
| Perfil | Edição de dados e preferências de adoção, conversas e configurações do aparelho. |

O Smart Match usa o cálculo determinístico do web. A contextualização opcional chama a Edge Function existente `analisar-compatibilidade`.

Em **Perfil → Configurações**, adotantes e guardiões podem seguir o tema do sistema, escolher o tema claro ou escuro e economizar dados ocultando as fotos nas listas. As preferências ficam salvas no aparelho.

## Painel de doadores e ONGs

Entre com a conta de responsável do site ou escolha **Criar conta de doador ou ONG** na tela de login. A barra inferior dá acesso a **Início**, **Anúncios**, **Candidaturas**, **Conversas** e **Perfil**. Em **Início** ou **Anúncios**, toque em **Adicionar pet** para preencher o anúncio e escolher até seis fotos JPG, PNG ou WebP de até 5 MB. A cidade e o estado vêm da aba **Perfil**.

O painel também permite editar ou excluir anúncios, consultar o dossiê das candidaturas recebidas, alterar seu andamento e responder às conversas. Os anúncios, fotos e candidaturas são gravados nas mesmas tabelas e no mesmo bucket usados pelo site. As permissões de publicação seguem o papel `guardian` do Supabase.

## Conta e Supabase

O cliente usa a configuração publicável em `src/services/supabase/projetoPublico.ts`. Para apontar para outro projeto, copie `.env.example` para `.env.local` e preencha a URL e a chave publicável do ambiente. O trigger do Supabase cria o perfil no cadastro. A sessão no aparelho é cifrada com AES-GCM. A chave de cifragem fica no SecureStore.

Os links de confirmação e recuperação usam o site ConnectPet por padrão. Depois de confirmar ou redefinir a senha pelo site, volte ao aplicativo e entre. Para ativar o retorno direto em uma compilação nativa, adicione `connectpet://auth/confirmar` e `connectpet://auth/recuperar` aos redirecionamentos do Auth e configure `EXPO_PUBLIC_AUTH_REDIRECT_BASE=connectpet://auth`. Se o ambiente exigir uma regra para parâmetros de consulta do Supabase, inclua a variante correspondente na lista de redirecionamentos. O retorno por PKCE deve abrir na mesma instalação que solicitou o e-mail.

O catálogo e as fotos usam `pets` e os endereços existentes do Storage. Os favoritos, o dossiê e o histórico usam as tabelas e políticas do projeto web. A conversa por anúncio usa `abrir_conversa_pet`, `caixa_conversas_pet` e Realtime. As mensagens da candidatura são consultadas separadamente para acompanhar os eventos gravados pelo backend.
