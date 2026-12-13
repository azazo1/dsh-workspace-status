import type { IJobs } from '@deepseek-ai/dsh-api-job-controller/client';
export declare const inject: string[];
export declare function apply(ctx: {
    slots: {
        inject: (name: string, callback: () => unknown) => unknown;
        register: <Props>(options: {
            name: string;
            id: string;
            order: number;
            inject: () => {
                hooks: {
                    jobs: IJobs['state'];
                };
                watchRows?: IJobs['watchRows'];
            };
        }, component: (props: Props) => unknown) => unknown;
    };
    jobs: IJobs;
}): void;
