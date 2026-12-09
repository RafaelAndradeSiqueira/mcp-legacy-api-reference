<div align="center">

<img src="docs/banner.png" width="820" alt="API legada → servidor MCP → agente de IA">

# MCP em APIs legadas — projeto referência

**Sua API REST antiga vira ferramenta de agente de IA sem que uma linha dela seja alterada.**

[![CI](https://github.com/RafaelAndradeSiqueira/mcp-legacy-api-reference/actions/workflows/ci.yml/badge.svg)](https://github.com/RafaelAndradeSiqueira/mcp-legacy-api-reference/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![MCP SDK](https://img.shields.io/badge/MCP_SDK-1.27-black)

[Servidor MCP](customers-mcp/) · [API legada](nodejs-fastify-mongodb-crud/) · [Reportar bug](../../issues)

</div>

---

Toda empresa tem uma API que ninguém quer mexer: funciona, tem cliente em produção e qualquer mudança vira risco. Este repositório mostra como colocar essa API nas mãos de um agente de IA (Copilot, Claude, Cursor) **sem tocar nela**. Um servidor [MCP](https://modelcontextprotocol.io) fica na frente, traduz linguagem natural em chamadas HTTP e absorve as esquisitices do legado.

```text
Você:   "Cadastra a Ana, telefone 11 99999-0000, e depois troca o telefone dela para 11 98888-0000"
Agente: create_customer → get_customer → update_customer
        ✔ Cliente Ana criado (id 6650f1…) e telefone atualizado.
```

## O que tem aqui

| Pasta | O que é | Autor |
|---|---|---|
| [`nodejs-fastify-mongodb-crud/`](nodejs-fastify-mongodb-crud/) | **A API legada**: CRUD de clientes em Fastify + MongoDB. Fica intocada, como se fosse o sistema de produção. | [Erick Wendel](https://github.com/ErickWendel) · MIT |
| [`customers-mcp/`](customers-mcp/) | **O servidor MCP**: expõe a API como tools, resources e prompts para qualquer agente compatível. | [Rafael de Andrade Siqueira](https://github.com/RafaelAndradeSiqueira) · ISC |

## Arquitetura

```mermaid
flowchart LR
    A[Agente de IA<br/>Copilot · Claude · Cursor] -- MCP / stdio --> B[customers-mcp]
    B -- HTTP REST --> C[API legada<br/>Fastify]
    C --> D[(MongoDB)]
```

Dentro do `customers-mcp`, cada camada tem uma responsabilidade só:

```text
mcp/            ← protocolo: tools, resources e prompts (o que o agente enxerga)
application/    ← regras de uso: busca parcial, update parcial
infrastructure/ ← adapter HTTP: status codes, timeout, formato de id do legado
domain/         ← schemas Zod compartilhados entre entrada, saída e validação
```

## O que este projeto ensina

- **O legado não muda, o adapter se adapta.** A API exige `name` e `phone` no `PUT`. A tool aceita só um deles e o serviço completa o outro com o valor atual.
- **Inconsistências morrem na borda.** O legado devolve `id` num endpoint e `_id` no outro. O cliente HTTP normaliza, e o agente sempre recebe `_id`.
- **Falha vira resposta, não travamento.** O `DELETE` legado de um id inexistente nunca responde. O adapter usa timeout e devolve `isError` ao agente.
- **Schema é contrato.** `inputSchema` e `outputSchema` em Zod dizem ao modelo o que mandar e garantem o que volta.
- **Testes de ponta a ponta de verdade.** Os testes sobem o servidor MCP como subprocesso, do mesmo jeito que um agente faria, e chamam a API real.

## Rodando local

Requer **Docker** e **Node.js 24+**.

```bash
git clone https://github.com/RafaelAndradeSiqueira/mcp-legacy-api-reference.git
cd mcp-legacy-api-reference/nodejs-fastify-mongodb-crud && docker compose up -d --wait
cd ../customers-mcp && npm install && npm test
```

A API legada sobe em `http://localhost:9999/v1` e os testes do MCP rodam contra ela. Para usar o MCP no VS Code, no Claude Desktop ou no Inspector, veja o [README do customers-mcp](customers-mcp/README.md).

## Stack

**API legada** Node.js 20 · Fastify 4 · MongoDB 6 · Docker Compose
**Servidor MCP** Node.js 24 (TypeScript nativo, sem build) · `@modelcontextprotocol/sdk` · Zod
**Testes** `node:test` nos dois projetos · GitHub Actions rodando o fluxo completo

## Créditos

A API legada é de [Erick Wendel](https://github.com/ErickWendel) ([repositório original](https://github.com/ErickWendel/nodejs-fastify-mongodb-crud)) e foi mantida como está, sob licença MIT. O servidor MCP foi construído na pós-graduação da UniPDS e evoluído aqui como projeto referência.

## Autor

**Rafael de Andrade Siqueira** · [GitHub](https://github.com/RafaelAndradeSiqueira)
