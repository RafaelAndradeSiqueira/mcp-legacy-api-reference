<div align="center">

# customers-agent

**Um agente que recebe um pedido em português e o executa de ponta a ponta na API legada, combinando dois servidores MCP.**

![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![LangChain](https://img.shields.io/badge/LangChain-1.x-1C3C3C?logo=langchain&logoColor=white)
![OpenRouter](https://img.shields.io/badge/LLM-OpenRouter-6566F1)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)

</div>

---

O [`customers-mcp`](../customers-mcp/) transforma a API legada em tools. Este projeto é o outro lado: **um agente próprio que consome essas tools**, sem depender do Copilot ou do Claude Desktop. Ele usa [LangChain](https://docs.langchain.com/oss/javascript/langchain/overview) para o loop do agente, um modelo do [OpenRouter](https://openrouter.ai) para raciocinar e dois servidores MCP para agir:

| Servidor MCP | Para que o agente usa |
|---|---|
| [`customers-mcp`](../customers-mcp/) | Listar, buscar, cadastrar, editar e remover clientes na API legada |
| [`@modelcontextprotocol/server-filesystem`](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem) | Ler e gravar arquivos, **só dentro da pasta `data/`** |

```text
POST /chat  { "question": "Cria 3 clientes de teste, salva em clientes.json e me mostra a lista" }

Agente: create_customer → create_customer → create_customer → list_customers → write_file
{
  "answer": "Criei Ana, Bruno e Carla e salvei os três em clientes.json. A lista atual tem 6 clientes: …",
  "toolCalls": ["create_customer", "create_customer", "create_customer", "list_customers", "write_file"]
}
```

## Como funciona

Segue a arquitetura do módulo 09 do curso: um grafo LangGraph com um nó de agente, que usa um `OpenRouterService` para falar com o modelo e com as tools MCP.

```mermaid
flowchart LR
    U[Você<br/>POST /chat ou npm run ask] --> S[server.ts<br/>Fastify]
    S --> G[graph.ts<br/>StateGraph]
    G --> N[agentNode]
    N --> O[OpenRouterService<br/>createAgent]
    O <-- raciocínio --> L[LLM<br/>OpenRouter]
    O -- MCP / stdio --> M[customers-mcp]
    O -- MCP / stdio --> F[server-filesystem<br/>pasta data/]
    M -- HTTP + Bearer token --> API[API legada]
```

1. O `server.ts` recebe a pergunta e invoca o grafo montado pelo `factory.ts`.
2. O `agentNode` chama `OpenRouterService.generateStructured()`, que cria o agente com o `createAgent` do LangChain e as tools do `mcpService`.
3. O `mcpService` sobe os dois servidores MCP (`tools/customersTool.ts` e `tools/fsTool.ts`) e converte as tools deles em tools do LangChain.
4. O modelo decide qual tool chamar, o resultado volta para ele, e o loop segue até a resposta final. Se o nó falhar, o grafo tenta de novo uma vez.
5. Recusas da API legada (401, 403, 429) chegam ao modelo como erro de tool com o motivo. O agente explica o que aconteceu em vez de quebrar.

## Rodando

Requer **Node.js 24+**, a [API legada](../nodejs-fastify-mongodb-crud/) no ar e as dependências do `customers-mcp` instaladas, porque o agente o executa direto da pasta vizinha.

```bash
cd ../nodejs-fastify-mongodb-crud && docker compose up -d --wait
cd ../customers-mcp && npm install
cd ../customers-agent && npm install && cp .env.example .env
```

No `.env`, preencha:

- `OPENROUTER_API_KEY`: crie em [openrouter.ai/keys](https://openrouter.ai/keys). Os modelos `:free` não cobram.
- `SERVICE_TOKEN`: gere com `npm run token`.

Depois, escolha como conversar com ele:

```bash
npm run ask -- "Cria 3 clientes de teste e salva em clientes.json"   # uma pergunta, via app.inject no /chat
npm start                                                             # API HTTP em http://localhost:3000
npm run langgraph:serve                                               # LangGraph Studio, para ver o grafo rodando
```

> [!CAUTION]
> O `npm run langgraph:serve` (LangGraph Studio) expõe o grafo em `localhost` **sem autenticação** e com o `SERVICE_TOKEN` do `.env`. Use para estudar localmente e, de preferência, com um token só de leitura (usuário `ananeri`).

```bash
curl -X POST http://localhost:3000/chat \
  -H "Content-Type: application/json" \
  -d '{"question": "Quais clientes têm telefone começando com 11?"}'
```

### Configuração

| Variável | Padrão | Descrição |
|---|---|---|
| `OPENROUTER_API_KEY` | — (obrigatória) | Chave do OpenRouter |
| `OPENROUTER_MODELS` | `nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free` | Modelos em ordem de preferência. O OpenRouter cai para o próximo se o primeiro falhar. Use modelos com suporte a *tools* |
| `SERVICE_TOKEN` | — (obrigatória) | Token da API legada, repassado ao `customers-mcp` |
| `CUSTOMERS_API_URL` | `http://localhost:9999/v1` | URL da API legada |
| `PORT` | `3000` | Porta do `npm start` |
| `HOST` | `127.0.0.1` | Interface onde o `npm start` escuta. Fora de `localhost`, exige `AGENT_API_KEY` |
| `AGENT_API_KEY` | — | Se definida, o `POST /chat` exige `Authorization: Bearer <AGENT_API_KEY>` |
| `DATA_DIR` | `data` | Única pasta que o agente consegue ler e gravar |
| `LANGSMITH_API_KEY` / `LANGCHAIN_TRACING_V2` / `LANGCHAIN_PROJECT` | tracing desligado | Opcional: envia cada execução do agente para o [LangSmith](https://smith.langchain.com) |

> [!IMPORTANT]
> Quem fala com o `/chat` age com o `SERVICE_TOKEN` do agente. Por isso o servidor escuta só em `127.0.0.1`, se recusa a abrir para a rede sem `AGENT_API_KEY` e, sem a chave, só aceita requisições com `Host` e `Origin` locais (o que bloqueia sites tentando falar com ele pelo seu navegador). O prompt manda tratar o conteúdo de clientes e arquivos como dado, não como instrução, mas isso não é garantia: o limite real é o papel do token. Se o agente só precisa consultar, gere o token com o usuário `ananeri` (member): as escritas passam a voltar 403.

> [!NOTE]
> Os modelos gratuitos do OpenRouter mudam com frequência: o modelo usado no curso já saiu do ar. Se um deles sumir, troque `OPENROUTER_MODELS` por outro modelo com *tools* listado em [openrouter.ai/models](https://openrouter.ai/models?supported_parameters=tools).

## Testes

Os testes não gastam crédito de LLM. Eles usam o `fakeModel` do LangChain para roteirizar as decisões do modelo, mas as tools são **reais**: os dois servidores MCP sobem de verdade e chamam a API legada.

```bash
npm test
npm run typecheck
```

| Teste | O que prova |
|---|---|
| Carrega as tools dos dois servidores | O `mcpService` conecta e expõe `list_customers`, `create_customer`, `write_file`… |
| Cria um cliente e salva em arquivo | O grafo encadeia os dois MCPs: `create_customer` → `get_customer` → `write_file`, e o arquivo contém o `_id` gerado pela API |
| Token só de leitura | O 403 do legado chega ao modelo como erro de tool, e o agente responde em vez de quebrar |
| Retry do grafo | O `agentNode` tenta de novo uma vez se o modelo falhar e para na segunda falha, guardando o erro |
| `POST /chat` | Resposta com `answer` e `toolCalls`, 400 sem pergunta, 502 quando o modelo falha, 401 sem a `AGENT_API_KEY`, 403 para `Host`/`Origin` externos sem chave |

## Estrutura

```text
src/
├── index.ts                     # npm start (servidor) ou npm run ask (pergunta via app.inject)
├── server.ts                    # createServer: POST /chat e /health
├── config.ts                    # ModelConfig do OpenRouter
├── graph/
│   ├── factory.ts               # buildGraph (também usado pelo LangGraph Studio)
│   ├── graph.ts                 # StateGraph: START → agent → END, com 1 retry
│   ├── state.ts                 # estado do grafo (Zod)
│   └── nodes/agentNode.ts       # chama o OpenRouterService
├── prompts/v1/agentNode.ts      # system prompt
├── services/
│   ├── openRouterService.ts     # ChatOpenAI + createAgent + generateStructured
│   └── mcpService.ts            # MCPAdapter com os servidores abaixo
└── tools/
    ├── customersTool.ts         # customers-mcp deste repositório
    └── fsTool.ts                # server-filesystem restrito a data/
langgraph.json                   # grafo exposto no LangGraph Studio
```

## Diferenças em relação ao módulo 09 do curso

| Curso | Aqui |
|---|---|
| Executa `@erickwendel/ew-customers-mcp` via `npx` | Executa o `customers-mcp` deste repositório, sem publicar nada |
| Filesystem MCP baixado via `npx` em toda execução | Dependência fixada no `package.json` |
| `MultiServerMCPClient` (API 1.x, depreciada) | `MCPAdapter` (API 2.x), mesmo formato de configuração |
| Modelo `arcee-ai/trinity-large-preview:free` | Saiu do OpenRouter; modelos configuráveis em `OPENROUTER_MODELS` |
| Em erro, o nó se repete sem limite e reenvia a mensagem de erro como pergunta | Repete uma vez, sempre com a pergunta original, e o `/chat` responde 502 se falhar de novo |
| `/chat` devolve só o texto | Devolve `{ answer, toolCalls }` |
| Pergunta fixa no `index.ts` | Pergunta pela linha de comando: `npm run ask -- "…"` |
| `/chat` aberto em `0.0.0.0` | Escuta em `127.0.0.1`; para expor na rede, exige `AGENT_API_KEY` |
| Sem testes | 10 testes, os do grafo contra os MCPs reais |

## Autor

**Rafael de Andrade Siqueira** · [GitHub](https://github.com/RafaelAndradeSiqueira)
