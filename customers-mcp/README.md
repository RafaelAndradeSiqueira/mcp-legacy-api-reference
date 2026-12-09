<div align="center">

# customers-mcp

**Um servidor MCP que deixa um agente de IA operar uma API REST legada de clientes falando português.**

![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-native-3178C6?logo=typescript&logoColor=white)
![MCP SDK](https://img.shields.io/badge/MCP_SDK-1.27-black)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)

</div>

---

A [API de clientes](../nodejs-fastify-mongodb-crud/) é um CRUD comum em Fastify + MongoDB. Ela não sabe nada de IA e não precisa saber. Este servidor [MCP](https://modelcontextprotocol.io) fica na frente dela e publica cada operação como uma **tool** com schema tipado. Assim, o Copilot, o Claude ou qualquer cliente MCP consegue listar, buscar, cadastrar, editar e remover clientes a partir de um pedido em linguagem natural.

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
| Erros 4xx/5xx chegam com corpo variado | Vira `CustomerApiError` com status e mensagem legível para o agente |
| Não existe endpoint de busca | Filtra a listagem em memória por trecho de nome/telefone |

## Rodando

Requer **Node.js 24+**, que executa TypeScript nativamente, sem build. Também é preciso ter a [API legada](../nodejs-fastify-mongodb-crud/) rodando:

```bash
cd ../nodejs-fastify-mongodb-crud && docker compose up -d --wait
cd ../customers-mcp && npm install
npm run mcp:inspect
```

O último comando abre o **MCP Inspector** no navegador, onde dá para chamar cada tool, ler o resource e testar o prompt manualmente.

### Configuração

| Variável | Padrão | Descrição |
|---|---|---|
| `CUSTOMERS_API_URL` | `http://localhost:9999/v1` | URL base da API legada |

## Usando com um agente

### VS Code (Copilot Chat, modo Agent)

O projeto já traz [`.vscode/mcp.json`](.vscode/mcp.json). Abra a pasta `customers-mcp` no VS Code, inicie o servidor pelo ícone de MCP e peça no chat:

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
      "env": { "CUSTOMERS_API_URL": "http://localhost:9999/v1" }
    }
  }
}
```

### Claude Desktop / Claude Code

Em `claude_desktop_config.json` (chave `mcpServers`), use o mesmo bloco `command`/`args`/`env`. No Claude Code:

```bash
claude mcp add customers-mcp -e CUSTOMERS_API_URL=http://localhost:9999/v1 -- node /caminho/para/customers-mcp/src/index.ts
```

## Testes

Os testes sobem o servidor MCP como subprocesso via stdio, exatamente como um agente faz, e chamam a API legada real. Por isso ela precisa estar rodando.

```bash
npm test            # roda a suíte uma vez
npm run test:dev    # watch mode + inspector
npm run typecheck   # tsc --noEmit
```

Cobertura atual: listagem, criação, busca por `_id`, busca parcial por nome, update completo e parcial, remoção, erro da API propagado como `isError`, resource `api-info` e o prompt `find_customer_prompt`.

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
tests/
├── helpers.ts                       # cria um client MCP real via stdio
├── tools/  resources/  prompts/
```

**Para adicionar uma tool:** crie `src/mcp/tools/minhaTool.ts` exportando `registerMinhaTool(server, service)`, registre em [`server.ts`](src/mcp/server.ts) e cubra com um teste em `tests/tools/`.

## Scripts

| Script | O que faz |
|---|---|
| `npm start` | Sobe o servidor (é o que os clientes MCP executam) |
| `npm run start:dev` | Watch mode + Node inspector |
| `npm test` | Roda todos os testes |
| `npm run test:dev` | Testes em watch mode |
| `npm run typecheck` | Checagem de tipos com `tsc` |
| `npm run mcp:inspect` | Abre o MCP Inspector |

## Licença

ISC. Veja [LICENSE](LICENSE).

## Autor

**Rafael de Andrade Siqueira** · [GitHub](https://github.com/RafaelAndradeSiqueira)
