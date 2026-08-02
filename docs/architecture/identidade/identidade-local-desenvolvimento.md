# Identidade local temporária de desenvolvimento

## Status e finalidade

Esta identidade existe apenas para personalizar o aplicativo durante desenvolvimento e validação individual. Ela não representa conta, login, autenticação, autorização ou identidade global.

Na primeira execução, o aplicativo solicita somente o nome preferido, gera um UUID opaco para a instalação e persiste o registro no AsyncStorage. Execuções posteriores restauram o mesmo registro sem repetir a coleta. Alterar o nome preserva o identificador da instalação.

## Fronteira arquitetural

Consumidores acessam a identidade exclusivamente por `ProvedorIdentidadeUsuario`. A implementação `ProvedorIdentidadeLocalDesenvolvimento` encapsula o repositório local e poderá ser substituída por um provedor autenticado sem alterar os contratos atuais do aplicativo.

O modelo usa o discriminador `desenvolvimento_local` para impedir que seja confundido com identidade autenticada.

## Limites de segurança

`instalacaoId` não é segredo, credencial ou identificador de usuário. Nesta etapa ele permanece exclusivamente no AsyncStorage do dispositivo e não é enviado ao backend por cabeçalho, corpo, query string ou qualquer outro mecanismo.

Não há integração com Supabase, login, senha, recuperação, JWT, JWKS, organizações ou sincronização. Os contratos de diagnóstico V1, a `PortaDiagnostico`, a `PortaDiagnosticoHttp` e o backend permanecem inalterados.

Uma associação futura entre instalação e conta autenticada dependerá de decisão arquitetural explícita e não reutilizará automaticamente o UUID como identidade de segurança.
