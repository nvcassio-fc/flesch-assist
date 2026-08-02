# Versão controlada para testes no celular — Etapa 3.1.4

## Escopo

Este roteiro prepara uma Development Build Android para validação manual do
estado encerrado no commit
`a26586f1d1e366f76d7998e14428a0d4207794eb`. Ele não habilita chamadas reais
de diagnóstico, não altera a arquitetura e não inicia a Etapa 3.1.5.

## Estado da preparação em 2 de agosto de 2026

Configuração já disponível no repositório:

- projeto Expo/EAS: `cassio.nv/flesch-assist`;
- EAS project ID: `779b71f0-9251-424d-a225-98aa1a3e1913`;
- pacote Android: `com.minerva.fleschassist`;
- `expo-dev-client` instalado;
- perfil EAS `development` com distribuição interna e saída APK;
- permissões Android de microfone configuradas;
- projeto managed, sem diretório `android/` versionado.

A resolução pública da configuração Expo foi validada com sucesso. O EAS CLI
`21.4.0` encontrou uma sessão autenticada como `cassio.nv` e concluiu o build
remoto sem solicitar interação ou adicionar credenciais ao repositório.

Artefato controlado:

- Build ID: `726f08d0-29b0-458a-a19c-786042b25444`;
- perfil: `development`;
- distribuição: interna;
- commit: `a26586f1d1e366f76d7998e14428a0d4207794eb`;
- conclusão: `2026-08-02T19:43:30.455Z`;
- expiração do artefato EAS: `2026-08-16T19:30:39.635Z`;
- download EAS:
  `https://expo.dev/artifacts/eas/YQ_AgaMthzKi97q3TsB9Jgd0OlQXzBHnOmDUHGCU5jM.apk`;
- cópia local: `dist/android/flesch-assist-development-a26586f.apk`;
- tamanho: `210992958` bytes;
- SHA-256:
  `AD744FB3D4F1655530140144DB6765884174E9A1384C5E9640DB870D10070030`.

Validações concluídas:

- o preflight local de empacotamento Android passou com 1.444 módulos e
  `metadata.json` válido; esse resultado valida o bundle JavaScript, não gera
  nem substitui um APK;
- o build remoto terminou com estado `FINISHED` para o commit esperado;
- o APK baixado é um arquivo ZIP íntegro com 1.705 entradas, contém
  `AndroidManifest.xml`, `resources.arsc`, nove arquivos DEX e bibliotecas
  `arm64-v8a`;
- o artefato veio do build EAS autenticado. A assinatura Android não foi
  inspecionada localmente porque este ambiente não possui `apksigner`;
- a inicialização em aparelho físico ainda precisa ser confirmada;
- nenhum segredo ou credencial foi adicionado ao repositório.

## Reprodução do build

Pré-requisitos:

- sessão autenticada na conta Expo com acesso ao projeto;
- acesso liberado ao EAS CLI e ao serviço de build;
- credencial de assinatura Android do projeto disponível no EAS. Na primeira
  geração, a criação da chave pode exigir confirmação interativa;
- árvore Git limpa no commit que será testado.

Executar a partir da raiz:

```powershell
npx.cmd --yes eas-cli@latest whoami
npx.cmd --yes eas-cli@latest build --platform android --profile development --wait
```

Não usar `--non-interactive` na primeira geração se a chave Android ainda não
existir. A chave deve permanecer no serviço de credenciais do EAS ou em cofre
equivalente; ela não deve ser salva no repositório.

Registrar ao final:

- ID e URL do build;
- commit incorporado;
- horário de conclusão;
- nome e tamanho do APK;
- identidade da chave de assinatura;
- SHA-256 do artefato.

Exemplo para recalcular o hash depois do download:

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\flesch-assist-development.apk
```

## Instalação e inicialização

1. Baixar o APK somente pela página do build EAS da conta autorizada.
2. Conferir o SHA-256 registrado.
3. No Android, permitir temporariamente a instalação pelo aplicativo usado
   para abrir o APK.
4. Instalar como atualização quando a assinatura for a mesma. Não desinstalar
   a versão anterior se o objetivo for testar a persistência da identidade.
5. Se ocorrer conflito de assinatura, registrar o fato antes de desinstalar;
   a desinstalação apaga o AsyncStorage e força uma nova primeira execução.
6. No computador, iniciar o Metro:

```powershell
npx.cmd expo start --dev-client --lan
```

7. Manter computador e celular na mesma rede local e abrir o endereço pelo
   Development Client.
8. Registrar modelo do celular, versão do Android, rede e commit testado.

A Development Build depende do Metro para carregar o aplicativo. Ela não é um
APK autônomo de homologação. Se for necessário testar sem computador ou rede
local, será preciso planejar separadamente um perfil interno não-dev-client;
isso não faz parte desta preparação.

## Critério de inicialização correta

Marcar como aprovado somente quando:

- o Development Client abre sem encerramento inesperado;
- o bundle do commit esperado é carregado;
- não há tela vermelha, erro de módulo nativo ou ciclo de recarregamento;
- o portão de identidade aparece na primeira execução limpa;
- depois da identidade pronta, a tela principal é exibida;
- uma segunda abertura restaura o nome sem repetir a coleta;
- os temas claro e escuro não impedem leitura ou interação;
- microfone e agenda solicitam apenas as permissões esperadas.

## Checklist manual — bancada e oficina

### Registro da execução

- [ ] Build ID e URL registrados.
- [ ] Commit conferido como `a26586f1d1e366f76d7998e14428a0d4207794eb`.
- [ ] SHA-256 do APK registrado e conferido.
- [ ] Modelo do celular e versão do Android registrados.
- [ ] Tipo de rede registrado: Wi-Fi da oficina, hotspot ou outra.
- [ ] Horário de início e término registrados.
- [ ] Resultado acompanhado de evidência e observação quando falhar.

### Instalação e identidade local

- [ ] APK instala sem conflito de assinatura.
- [ ] Aplicativo inicia sem erro nativo ou tela vermelha.
- [ ] Instalação limpa solicita somente o nome preferido.
- [ ] Nome vazio ou inválido não conclui a coleta.
- [ ] Nome válido libera a tela principal.
- [ ] Fechar e abrir o aplicativo não solicita o nome novamente.
- [ ] O nome reaparece na saudação.
- [ ] Atualizar o APK preserva a identidade quando a assinatura é mantida.
- [ ] Nenhum `instalacaoId` é exibido, falado ou solicitado ao usuário.

### Conversa por texto e voz

- [ ] Comando de conversa por texto produz resposta e não trava a interface.
- [ ] Entrada vazia recebe orientação apropriada.
- [ ] Comando desconhecido usa o fallback de conversa.
- [ ] Permissão do microfone é solicitada no primeiro uso da voz.
- [ ] Negar a permissão não encerra o aplicativo.
- [ ] Conceder a permissão permite reconhecer um comando em português.
- [ ] A resposta falada termina e devolve a interface ao estado ocioso.
- [ ] Encerrar o modo conversa interrompe escuta ou fala em andamento.
- [ ] Texto parcial não permanece preso depois do encerramento.

### Agenda

Usar compromissos de teste identificáveis e removê-los ao final.

- [ ] Listar a agenda solicita permissão somente quando necessário.
- [ ] Negar acesso produz erro controlado, sem encerramento inesperado.
- [ ] Conceder acesso permite listar os compromissos do dia.
- [ ] Criar `agendar revisão amanhã às 14h` mostra título, data e horário.
- [ ] O compromisso criado aparece no calendário do Android.
- [ ] Cancelar um horário exige confirmação antes de apagar.
- [ ] Responder `não cancelar` preserva o compromisso.
- [ ] Responder `confirmar` remove o compromisso correto.
- [ ] Dois compromissos no mesmo horário exigem seleção explícita.
- [ ] `agendar diagnóstico do carro amanhã às 14h` continua sendo Agenda,
  não uma análise automotiva.

### FerramentaDiagnostico no estado seguro atual

O resultado esperado nesta versão é indisponibilidade controlada. Isso valida
roteamento e composição fechada, não uma análise real.

- [ ] `diagnosticar problema no carro` é reconhecido como diagnóstico.
- [ ] `meu motor está falhando` é reconhecido como diagnóstico.
- [ ] `acendeu uma luz no painel` é reconhecido como diagnóstico.
- [ ] A interface informa que o diagnóstico ainda não está habilitado.
- [ ] Nenhuma hipótese automotiva fictícia é apresentada.
- [ ] O aplicativo não fica preso em `Processando`.
- [ ] Uma nova operação de Agenda ou Conversa funciona depois da falha segura.
- [ ] A identidade local não aparece na mensagem, nos dados visíveis ou em
  qualquer evidência de transporte.

O `CardDiagnostico` de sucesso não é alcançável manualmente pela composição
padrão. Seus estados estruturados estão cobertos por testes automatizados, mas
a validação visual em aparelho exige uma porta segura injetada. Essa conexão
não será feita embutindo segredo no APK.

### Casos para repetir quando o backend real for habilitado

- [ ] `precisa_informacao`: faltam dados e são apresentadas perguntas úteis.
- [ ] `triagem`: hipóteses usam somente confiança baixa ou média.
- [ ] `risco`: alerta crítico orienta interromper o uso do veículo.
- [ ] `nao_suportado`: não inventa hipóteses fora do domínio.
- [ ] Verificações propostas são seguras e indicam quando exigem profissional.
- [ ] Resposta visual e `textoFalado` são coerentes.
- [ ] Sem rede produz falha controlada e não repete a chamada automaticamente.
- [ ] Timeout permite voltar ao estado ocioso.
- [ ] Limite de taxa ou orçamento produz erro controlado.
- [ ] Encerrar a conversa durante a análise cancela a operação.
- [ ] Nenhum conteúdo sensível aparece nos logs operacionais.

### Condições reais de oficina

- [ ] Repetir os fluxos com ruído ambiente moderado.
- [ ] Repetir com tela clara e escura.
- [ ] Repetir com Wi-Fi instável e mudança para dados móveis ou hotspot.
- [ ] Verificar legibilidade com brilho reduzido e sob iluminação forte.
- [ ] Confirmar que respostas de risco são percebidas antes das hipóteses.
- [ ] Não usar o aplicativo para decidir movimentar um veículo inseguro.
- [ ] Não inserir dados pessoais, placas, documentos ou segredos nos testes.

## O que falta para chamadas reais de diagnóstico

### No aplicativo

1. Uma estratégia de autenticação segura que produza credenciais temporárias
   por usuário. A identidade local atual não autentica e não pode ser usada
   para autorizar o backend.
2. Uma implementação concreta de `ProvedorCredenciaisBackend` ligada a essa
   autenticação, sem token permanente embutido no bundle ou no APK.
3. A URL HTTPS do backend de homologação, sem credenciais, query ou fragmento.
4. Criar `PortaDiagnosticoHttp` com URL e provedor de credenciais e injetá-la em
   `criarSistemaDeFerramentas`. Hoje a composição padrão usa deliberadamente
   `PortaDiagnosticoIndisponivel`.
5. Definir como a configuração de homologação é selecionada sem enfraquecer o
   comportamento fail-closed de builds sem autenticação.

Um token bearer estático dentro do aplicativo seria extraível do APK e não é
uma solução segura. Mesmo para uso individual, chamadas reais não devem ser
habilitadas dessa forma.

### No backend e no ambiente de homologação

1. Implantação privada ou controlada, alcançável pelo celular via HTTPS.
2. `OPENAI_API_KEY`, `OPENAI_SAFETY_HMAC_SECRET` e
   `BACKEND_AUTH_STATIC_TOKEN` distintos, cada um com pelo menos 32 bytes e
   fornecidos por cofre de segredos. O token estático é somente provisório para
   homologação controlada, não autenticação definitiva do aplicativo.
3. `BACKEND_AUTH_STRATEGY=static_bearer` e `BACKEND_AUTH_CLIENT_ID` definidos.
4. Modelo OpenAI e limites de tokens definidos e liberados para a conta.
5. Preços vigentes de entrada e saída informados para o cálculo de custo.
6. Limites de concorrência, taxa, orçamento, deadline, corpo e desligamento
   revisados para a sessão de testes.
7. `HOST` e `PORT` compatíveis com o provedor de hospedagem.
8. `/health` e `/ready` aprovados antes de liberar a rota de análise.
9. Rotação e revogação preparadas para todos os segredos provisórios.
10. Logs e métricas acessíveis sem conteúdo de pergunta, resposta, sessão,
    execução ou cabeçalhos de autenticação.

### Decisão bloqueante

O backend atual só aceita bearer estático, enquanto o aplicativo não possui um
meio seguro de receber ou renovar esse segredo. Assim, o caminho tecnicamente
correto para chamadas reais exige uma decisão explícita de autenticação de
homologação ou a autenticação definitiva. Até essa decisão, a composição
padrão deve continuar fechada.

## Encerramento da sessão manual

- [ ] Remover compromissos criados para o teste.
- [ ] Revogar permissões temporárias que não devam permanecer.
- [ ] Remover APKs copiados por canais não controlados.
- [ ] Guardar build ID, hash, dispositivo, resultados e evidências.
- [ ] Registrar defeitos sem incluir dados pessoais ou segredos.
- [ ] Confirmar que nenhuma credencial foi adicionada ao repositório.
