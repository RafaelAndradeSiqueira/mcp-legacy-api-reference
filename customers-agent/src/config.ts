export type ModelConfig = {
    apiKey: string;
    httpReferer: string;
    xTitle: string;

    provider: {
        sort: {
            by: string;
            partition: string;
        };
    };

    models: string[];
    temperature: number;
    maxTokens: number;
};

const DEFAULT_MODELS = 'nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free';

console.assert(process.env.OPENROUTER_API_KEY, 'OPENROUTER_API_KEY is not set in environment variables');

export const config: ModelConfig = {
    apiKey: process.env.OPENROUTER_API_KEY ?? '',
    httpReferer: '',
    xTitle: 'customers-agent',
    models: (process.env.OPENROUTER_MODELS ?? DEFAULT_MODELS)
        .split(',')
        .map(model => model.trim())
        .filter(Boolean),
    provider: {
        sort: {
            by: 'throughput',
            partition: 'none',
        },
    },
    temperature: 0.2,
    maxTokens: 2048,
};
