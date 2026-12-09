import { StateGraph, START, END } from '@langchain/langgraph';
import { agentNode } from './nodes/agentNode.ts';
import { OpenRouterService } from '../services/openRouterService.ts';
import { GraphAnnotation, type GraphState } from './state.ts';

export const MAX_ATTEMPTS = 2;

export function buildGraphPipeline(openRouterService: OpenRouterService) {
    return new StateGraph(GraphAnnotation)
        .addNode('agent', agentNode(openRouterService))

        .addEdge(START, 'agent')
        .addConditionalEdges('agent', (state: GraphState) =>
            state.error && (state.attempts ?? 0) < MAX_ATTEMPTS ? 'agent' : END
        )
        .compile();
}
