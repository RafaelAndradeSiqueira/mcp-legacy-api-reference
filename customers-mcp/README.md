<div align="center">

# customers-mcp

**Um servidor MCP que deixa um agente de IA operar uma API REST legada de clientes falando português.**

![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-native-3178C6?logo=typescript&logoColor=white)
![MCP SDK](https://img.shields.io/badge/MCP_SDK-1.27-black)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)

</div>

---

A [API de clientes](../nodejs-fastify-mongodb-crud/) é um CRUD em Fastify + MongoDB protegido por token, papéis e rate limit. Ela não sabe nada de IA e não precisa saber. Este servidor [MCP](https://modelcontextprotocol.io) fica na frente dela e publica cada operação como uma **tool** com schema tipado. Assim, o Copilot, o Claude ou qualquer cliente MCP consegue listar, buscar, cadastrar, editar e remover clientes a partir de um pedido em linguagem natural.

## O que ele expõe

| Tipo | Nome | O que faz |
|---|---|---|
| 🔧 Tool | `list_customers` | Lista todos os clientes, ordenados por nome |
| 🔧 Tool | `get_customer` | Busca por `_id`, ou por trecho de `name`/`phone` (sem diferenciar maiúsculas) |
| 🔧 Tool | `create_customer` | Cadastra um cliente com `name` e `phone` |
| 🔧 Tool | `update_customer` | Atualiza `name` e/ou `phone`; o campo omitido mantém o valor atual |
| 🔧 Tool | `delete_customer` | Remove um cliente (marcada como `destructiveHint`) |
| 📄 Resource | `customers://api-info` | Descreve os endpoints da API legada que o servidor encapsula |
| 💬 Prompt | `find_customer_prompt` | Prompt pronto para buscar um cliente por qualquer combinação de campos |

## Como o legado é domado

A API legada tem algumas esquisitices. Elas são tratadas no adapter, e o agente nunca as vê:

| Comportamento da API legada | O que o MCP faz |
|---|---|
| `PUT` exige `name` **e** `phone` | Busca o cliente atual e completa o campo que faltou |
| `GET /customers/:id` devolve `id`; a listagem devolve `_id` | Normaliza tudo para `_id` |
| `DELETE` de id inexistente nunca responde | Timeout de 10s e resposta com `isError: true` |
| Toda rota exige `Authorization: Bearer` | Envia o `SERVICE_TOKEN` em toda chamada; sem token, o servidor não sobe |
| 401 / 403 / 429 | Viram `isError` com motivo claro: token inválido, papel sem permissão de escrita, rate limit com tempo de espera |
| Erros 4xx/5xx chegam com corpo variado | Vira `CustomerApiError` com status e mensagem legível para o agente |
| Não existe endpoint de busca | Filtra a listagem em memória por trecho de nome/telefone |

## Rodando

Requer **Node.js 24+**, que executa TypeScript nativamente, sem build. Também é preciso ter a [API legada](../nodejs-fastify-mongodb-crud/) rodando:

```bash
cd ../nodejs-fastify-mongodb-crud && docker compose up -d --wait
cd ../customers-mcp && npm install && cp .env.example .env
npm run token          # imprime um service token novo
npm run mcp:inspect
```

O último comando abre o **MCP Inspector** no navegador. Cole o token em *Environment Variables* como `SERVICE_TOKEN` e conecte: dá para chamar cada tool, ler o resource e testar o prompt manualmente.

### Service token

A API legada emite tokens em `POST /v1/auth/service-token` (usuário, senha e um `adminSuperSecret`). O `npm run token` faz essa chamada com as credenciais de demonstração do legado, que podem ser trocadas por `API_USERNAME`, `API_PASSWORD` e `API_ADMIN_SUPER_SECRET`.

| Usuário | Papel | O agente consegue |
|---|---|---|
| `rafael` (padrão do `.env.example`) | admin | ler, cadastrar, editar e remover |
| `erickwendel` | admin | ler, cadastrar, editar e remover |
| `ananeri` | member | só ler; escritas voltam como `isError` 403 |

Os tokens ficam em memória na API: **ao reiniciar a API, gere um novo**. Cada token tem seu próprio limite de requisições por minuto.

### Configuração

Os scripts `npm` carregam o `.env` se ele existir (modelo em [`.env.example`](.env.example)). Clientes MCP como o VS Code e o Claude passam as variáveis pelo próprio `env`.

| Variável | Padrão | Descrição |
|---|---|---|
| `CUSTOMERS_API_URL` | `http://localhost:9999/v1` | URL base da API legada |
| `SERVICE_TOKEN` | — (obrigatória) | Token enviado como `Bearer` em toda chamada à API |
| `API_USERNAME` / `API_PASSWORD` / `API_ADMIN_SUPER_SECRET` | credenciais de demonstração do legado | Usadas só pelo `npm run token` e pelos testes |

## Usando com um agente

### VS Code (Copilot Chat, modo Agent)

O projeto já traz [`.vscode/mcp.json`](.vscode/mcp.json). Abra a pasta `customers-mcp` no VS Code e inicie o servidor pelo ícone de MCP. O VS Code pede o service token (campo de senha, não fica salvo no arquivo). Depois é só pedir no chat:

```text
Lista os clientes cadastrados
Cadastra a Ana Souza com telefone 11 99999-0000
Troca o telefone da Ana para 11 98888-0000
Remove o cliente Chapolin
```

Para usar o servidor de qualquer outro workspace, aponte para o caminho absoluto:

```json
{
  "servers": {
    "customers-mcp": {
      "command": "node",
      "args": ["C:/caminho/para/customers-mcp/src/index.ts"],
      "env": {
        "CUSTOMERS_API_URL": "http://localhost:9999/v1",
        "SERVICE_TOKEN": "<token gerado com npm run token>"
      }
    }
  }
}
```

### Claude Desktop / Claude Code

Em `claude_desktop_config.json` (chave `mcpServers`), use o mesmo bloco `command`/`args`/`env`. No Claude Code:

```bash
claude mcp add customers-mcp -e CUSTOMERS_API_URL=http://localhost:9999/v1 -e SERVICE_TOKEN=<token> -- node /caminho/para/customers-mcp/src/index.ts
```

## Testes

Os testes sobem o servidor MCP como subprocesso via stdio, exatamente como um agente faz, e chamam a API legada real. Por isso ela precisa estar rodando. Cada suíte pede o próprio service token, então ninguém precisa gerar token para testar.

```bash
npm test            # roda a suíte uma vez
npm run test:dev    # watch mode + inspector
npm run typecheck   # tsc --noEmit
```

Cobertura atual: listagem, criação, busca por `_id`, busca parcial por nome, update completo e parcial, remoção, erro da API propagado como `isError`, servidor recusando subir sem token, token inválido (401), token de member sem permissão de escrita (403), rate limit (429), resource `api-info` e o prompt `find_customer_prompt`.

## Estrutura

```text
src/
├── index.ts                         # entrypoint: conecta o servidor ao transporte stdio
├── config.ts                        # variáveis de ambiente
├── domain/customer.ts               # schemas Zod (entrada, saída, tipos)
├── application/customerService.ts   # regras: busca parcial, update parcial
├── infrastructure/customerHttpClient.ts  # adapter da API legada
└── mcp/
    ├── server.ts                    # registra tools, resources e prompts
    ├── tools/                       # uma tool por arquivo
    ├── resources/apiInfo.ts
    └── prompts/findCustomer.ts
scripts/serviceToken.ts              # gera um service token na API legada
tests/
├── helpers.ts                       # cria um client MCP real via stdio, com token
├── tools/  resources/  prompts/
```

**Para adicionar uma tool:** crie `src/mcp/tools/minhaTool.ts` exportando `registerMinhaTool(server, service)`, registre em [`server.ts`](src/mcp/server.ts) e cubra com um teste em `tests/tools/`.

## Scripts

| Script | O que faz |
|---|---|
| `npm start` | Sobe o servidor (é o que os clientes MCP executam) |
| `npm run start:dev` | Watch mode + Node inspector |
| `npm run token` | Gera e imprime um service token da API legada |
| `npm test` | Roda todos os testes |
| `npm run test:dev` | Testes em watch mode |
| `npm run typecheck` | Checagem de tipos com `tsc` |
| `npm run mcp:inspect` | Abre o MCP Inspector |

## Licença

ISC. Veja [LICENSE](LICENSE).

## Autor

**Rafael de Andrade Siqueira** · [GitHub](https://github.com/RafaelAndradeSiqueira)
