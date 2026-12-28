/** Main working-tree view stylesheet injected with the component. */
export const STYLE = `
.gm-root{height:100%;min-height:0;display:flex;flex-direction:column;position:relative;z-index:1;color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size-secondary,13px);line-height:1.5;box-sizing:border-box}
.gm-toolbar{flex:none;position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:8px;min-height:44px;padding:4px 10px 4px 20px;flex-wrap:wrap;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base)}
.gm-heading{flex:none;display:flex;align-items:baseline;gap:10px;max-width:26%;overflow:hidden}
.gm-heading-text{flex:none;font-size:14px;font-weight:600;white-space:nowrap}
.gm-spacer{flex:auto;min-width:0}
.gm-seg{flex:none;display:inline-flex;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.gm-seg button{border:0;background:0 0;font:inherit;font-size:12px;color:var(--dsw-alias-label-secondary);padding:4px 9px;cursor:pointer;white-space:nowrap;transition:background .12s ease,color .12s ease}
.gm-seg button+button{border-left:.5px solid var(--dsw-alias-border-l1)}
.gm-seg button:hover{color:var(--dsw-alias-label-primary)}
.gm-seg button[aria-pressed=true]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 15%,transparent);color:var(--dsw-alias-label-primary);font-weight:600}
.gm-seg button[aria-pressed=true]:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 20%,transparent)}
.gm-seg button[disabled]{opacity:.5;cursor:default}
.gm-tool{height:28px;flex:none;display:inline-flex;align-items:center;justify-content:center;gap:5px;border:0;background:0 0;padding:0 8px;border-radius:var(--dsw-radius-sm,4px);color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;font-size:12px;white-space:nowrap}
.gm-tool:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16));color:var(--dsw-alias-label-primary)}
.gm-tool-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);font-weight:600}
.gm-tool-active:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent);color:var(--dsw-alias-brand-primary)}
.gm-tool[disabled]{opacity:.45;cursor:default}
.gm-tool[aria-busy=true]{color:var(--dsw-alias-brand-primary)}
.gm-tool svg{width:15px;height:15px;display:block;flex:none}
.gm-bar{flex:none;display:flex;align-items:center;gap:14px;padding:8px 20px;flex-wrap:wrap;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.gm-bar-right{margin-left:auto;display:flex;align-items:center;gap:10px;flex:none}
.gm-meta{flex:none;display:flex;align-items:center;gap:14px;color:var(--dsw-alias-label-secondary);font-size:12px}
.gm-meta-warn{color:var(--dsw-alias-state-warn-primary)}
.gm-meta-ok{color:var(--dsw-alias-state-success-primary)}
.gm-search{flex:none;width:320px;max-width:45vw;min-width:160px}
.gm-search input{width:100%;box-sizing:border-box;font:inherit;font-size:12px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);padding:5px 9px;outline:none}
.gm-search input:focus{border-color:var(--dsw-alias-brand-primary)}
.gm-search input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.7}
.gm-chips{flex:none;display:flex;align-items:center;gap:6px;padding:8px 20px 10px;flex-wrap:wrap;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.gm-chip{display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:11px;line-height:1.4;padding:2px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border:.5px solid var(--dsw-alias-border-l1);cursor:pointer;white-space:nowrap}
.gm-chip:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.gm-chip[aria-pressed=false]{opacity:.38}
.gm-chip-dot{width:7px;height:7px;border-radius:50%;flex:none}
.gm-chip-dirty{color:var(--dsw-alias-state-warn-primary)}
.gm-chip-unknown{color:var(--dsw-alias-state-warn-primary)}
.gm-chip-error{color:var(--dsw-alias-state-error-primary)}
.gm-chip-track{display:inline-flex;gap:4px;font-size:10px;font-variant-numeric:tabular-nums}
.gm-up{color:var(--dsw-alias-state-warn-primary)}
.gm-up-ahead{color:var(--dsw-alias-brand-primary)}
.gm-down{color:var(--dsw-alias-label-secondary)}
.gm-dialog-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.42)}
.gm-dialog{width:min(440px,100%);box-sizing:border-box;display:flex;flex-direction:column;gap:10px;padding:18px 20px 16px;border:.5px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base);box-shadow:0 16px 48px rgba(0,0,0,.28);color:var(--dsw-alias-label-primary)}
.gm-dialog-title{margin:0;font-size:14px;font-weight:600;line-height:1.4}
.gm-dialog-text{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.6}
.gm-dialog-note{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.5;opacity:.85}
.gm-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:6px}
.gm-dialog-btn{height:30px;padding:0 13px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);background:0 0;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.gm-dialog-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-dialog-btn:focus{outline:none}
.gm-dialog-btn:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent);outline-offset:2px}
.gm-dialog-btn-primary{border-color:transparent;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent);color:var(--dsw-alias-brand-primary);font-weight:600}
.gm-dialog-btn-primary:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 17%,transparent)}
.gm-fetch-toast{position:absolute;top:52px;left:50%;transform:translateX(-50%);z-index:20;display:flex;align-items:flex-start;gap:10px;width:min(560px,calc(100% - 32px));max-height:60%;overflow:auto;box-sizing:border-box;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);box-shadow:0 8px 24px rgba(0,0,0,.18);font-size:12px;color:var(--dsw-alias-label-primary)}
.gm-fetch-toast-ok{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 55%,transparent)}
.gm-fetch-toast-partial,.gm-fetch-toast-timeout{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,transparent)}
.gm-fetch-toast-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,transparent)}
.gm-fetch-toast-icon{flex:none;display:flex;margin-top:1px;color:var(--dsw-alias-label-secondary)}
.gm-fetch-toast-ok .gm-fetch-toast-icon{color:var(--dsw-alias-state-success-primary)}
.gm-fetch-toast-partial .gm-fetch-toast-icon{color:var(--dsw-alias-state-warn-primary)}
.gm-fetch-toast-timeout .gm-fetch-toast-icon{color:var(--dsw-alias-state-warn-primary)}
.gm-fetch-toast-error .gm-fetch-toast-icon{color:var(--dsw-alias-state-error-primary)}
.gm-fetch-toast-body{flex:auto;min-width:0;display:flex;flex-direction:column;gap:2px}
.gm-fetch-toast-title{font-weight:600}
.gm-fetch-toast-text{color:var(--dsw-alias-label-secondary);line-height:1.5;word-break:break-word}
.gm-fetch-toast-close{flex:none;border:0;background:0 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:15px;line-height:1;padding:2px 5px;border-radius:3px;cursor:pointer}
.gm-fetch-toast-close:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16));color:var(--dsw-alias-label-primary)}
.gm-fetch-toast-close:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);outline-offset:2px}
.gm-fetch-toast-more{align-self:flex-start;margin-top:4px;padding:0;border:0;background:0 0;font:inherit;font-size:11px;line-height:1.5;color:var(--dsw-alias-brand-primary);cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.gm-fetch-toast-more:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);outline-offset:2px;border-radius:2px}
.gm-fetch-toast-details{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:4px;max-height:180px;overflow:auto}
.gm-fetch-toast-detail{display:flex;gap:6px;font-size:11px;line-height:1.4;color:var(--dsw-alias-label-secondary);word-break:break-word}
.gm-fetch-toast-repo{flex:none;font-weight:600;color:var(--dsw-alias-label-primary)}
.gm-fetch-toast-msg{flex:auto;min-width:0}
.gm-fetch-toast-detail-skip .gm-fetch-toast-msg{opacity:.75}
.gm-menu-layer{position:fixed;inset:0;z-index:1000}
.gm-menu{position:fixed;min-width:160px;padding:4px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-base);box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;flex-direction:column}
.gm-menu-item{display:flex;align-items:center;border:0;background:0 0;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1.6;padding:6px 10px;border-radius:4px;cursor:pointer;text-align:left;white-space:nowrap}
.gm-menu-item:hover,.gm-menu-item:focus-visible{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16));outline:none}
.gm-list{flex:auto;min-height:0;overflow:auto;padding:2px 0 24px;position:relative}
.gm-list::-webkit-scrollbar-track{margin:2px}
.gm-row{display:flex;align-items:flex-start;gap:10px;padding:4px 20px;cursor:pointer;outline:none;scroll-margin-top:56px}
.gm-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-row-remote{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,transparent)}
.gm-row-remote:hover{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent)}
.gm-row-remote .gm-rail{opacity:.35}
.gm-divider{display:flex;align-items:center;gap:10px;padding:8px 20px;color:var(--dsw-alias-state-warn-primary);font-size:11px;white-space:nowrap;scroll-margin-top:56px}
.gm-section{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;border:0;border-top:.5px solid var(--dsw-alias-border-l1);border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font:inherit;font-size:11px;white-space:nowrap;text-align:left;padding:7px 20px;margin-top:6px;cursor:pointer;color:var(--dsw-alias-label-secondary);scroll-margin-top:56px}
.gm-section:hover{color:var(--dsw-alias-label-primary)}
.gm-section::after{content:'';flex:auto;height:1px;background:currentColor;opacity:.25}
.gm-section-remote{color:var(--dsw-alias-state-warn-primary)}
.gm-section-remote:hover{color:var(--dsw-alias-state-warn-primary);opacity:.85}
.gm-caret{flex:none;display:block;opacity:.75}
.gm-divider::before,.gm-divider::after{content:'';flex:auto;height:1px;background:currentColor;opacity:.3}
.gm-row:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-row-open{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-row-graph{min-height:42px;padding-top:0;padding-bottom:0;align-items:stretch}
.gm-row-graph .gm-main{padding:4px 0;justify-content:center}
.gm-graph{flex:none;position:relative;display:flex;flex-direction:column;align-items:stretch;align-self:stretch;overflow:hidden}
.gm-graph-core{display:block;flex:none;width:100%;height:42px}
.gm-graph-ext{position:relative;flex:1 1 0;min-height:0;width:100%;overflow:hidden;pointer-events:none}
.gm-graph-ext-full{position:relative;flex:1 1 auto;width:100%;height:100%;overflow:hidden;pointer-events:none}
.gm-graph-track{position:absolute;top:0;bottom:0;width:2px;border-radius:0}
.gm-graph-continuation{flex:none;display:flex;flex-direction:column;align-items:stretch;align-self:stretch;overflow:hidden}
.gm-detail-row{display:flex;align-items:stretch}
.gm-detail-row-graph{padding:0 20px;gap:10px}
.gm-detail-row-graph .gm-detail{flex:1;min-width:0;margin:0 0 10px}
.gm-tree-list{padding:4px 0 24px}
.gm-tree-repo{margin:8px 16px 6px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;overflow:hidden;background:var(--dsw-alias-bg-base)}
.gm-tree-head{display:flex;align-items:center;gap:8px;padding:7px 14px;cursor:pointer;outline:none;user-select:none;background:var(--dsw-alias-bg-layer-1);border-bottom:.5px solid var(--dsw-alias-border-l1)}
.gm-tree-repo-collapsed .gm-tree-head{border-bottom:0}
.gm-tree-head:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-tree-head:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-tree-name{flex:none;max-width:240px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gm-tree-count{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gm-tree-dirty{flex:none;border:.5px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent);color:var(--dsw-alias-state-warn-primary);border-radius:3px;padding:0 6px;font:inherit;font-size:10px;line-height:1.5;cursor:pointer}
.gm-tree-dirty:hover{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 18%,transparent)}
.gm-tree-body{padding:2px 0}
.gm-tree-body .gm-row{padding-left:14px;padding-right:14px}
.gm-tree-body .gm-detail-row-graph{padding-left:14px;padding-right:14px}
.gm-tree-empty{padding:12px 14px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.gm-rail{flex:none;width:3px;border-radius:2px;align-self:stretch;margin:3px 0}
.gm-main{flex:auto;min-width:0;display:flex;flex-direction:column;gap:1px}
.gm-line1{display:flex;align-items:baseline;gap:8px;min-width:0}
.gm-line2{display:flex;align-items:baseline;gap:10px;min-width:0;font-size:11px;color:var(--dsw-alias-label-secondary)}
.gm-repo{flex:none;max-width:180px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gm-subject{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gm-branch{flex:none;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-brand-primary);font-size:11px}
.gm-refs{flex:none;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-brand-primary);font-size:11px;opacity:.85}
.gm-author{flex:none;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gm-time{flex:none;margin-left:auto;padding-left:8px;color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.gm-hash{flex:none;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);opacity:.85}
.gm-row-pending{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent)}
.gm-row-busy{flex:none;align-self:center;width:10px;height:10px;border:1.5px solid var(--dsw-alias-label-secondary);border-top-color:transparent;border-radius:50%;animation:gm-spin .8s linear infinite}
@keyframes gm-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.gm-row-busy{animation:none}}
.gm-merge{flex:none;font-size:10px;line-height:1.5;padding:0 5px;border-radius:3px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.gm-badge{flex:none;font-size:10px;line-height:1.5;padding:0 5px;border-radius:3px;border:.5px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.gm-badge-head{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.gm-badge-remote{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.gm-merge-block{margin:10px 0 0;border:.5px solid var(--dsw-alias-border-l1);border-radius:4px;background:var(--dsw-alias-bg-base);overflow:hidden}
.gm-merge-summary{padding:5px 10px;cursor:pointer;color:var(--dsw-alias-brand-primary);font-size:11px;user-select:none}
.gm-merge-list{margin:0;padding:0 10px 6px;list-style:none;max-height:220px;overflow:auto}
.gm-merge-item{display:flex;align-items:baseline;gap:8px;padding:1px 0;font-size:11px}
.gm-merge-date{flex:none;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gm-merge-subject{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gm-merge-hash{flex:none;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);color:var(--dsw-alias-label-secondary);opacity:.85}
.gm-range{flex:none;font:inherit;font-size:12px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);padding:4px 6px;outline:none;cursor:pointer}
.gm-detail{margin:0 20px 10px 33px;padding:10px 14px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);font-size:12px;line-height:1.6}
.gm-detail-loading{color:var(--dsw-alias-label-secondary);min-height:56px;display:flex;align-items:center;justify-content:center}
.gm-detail-error{color:var(--dsw-alias-state-error-primary)}
.gm-detail-grid{display:grid;grid-template-columns:64px minmax(0,1fr);gap:3px 12px;align-items:baseline}
.gm-detail-key{color:var(--dsw-alias-label-secondary);font-size:11px}
.gm-detail-mono{font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:11px;word-break:break-all;user-select:all}
.gm-detail-message{margin:10px 0 0;padding:8px 10px;background:var(--dsw-alias-bg-base);border-radius:4px;border:.5px solid var(--dsw-alias-border-l1);white-space:pre-wrap;word-break:break-word;font-family:inherit;font-size:12px;line-height:1.65;max-height:200px;overflow:auto}
.gm-detail-files-head{margin:12px 0 4px;color:var(--dsw-alias-label-secondary);font-size:11px}
.gm-detail-empty{color:var(--dsw-alias-label-secondary);font-size:11px}
.gm-detail-files{margin:0;padding:0;list-style:none;max-height:240px;overflow:auto}
.gm-file{display:flex;align-items:baseline;gap:8px;padding:1px 0;font-size:11px}
.gm-file-status{flex:none;width:16px;text-align:center;font-weight:600}
.gm-file-A{color:var(--dsw-alias-state-success-primary)}
.gm-file-D{color:var(--dsw-alias-state-error-primary)}
.gm-file-M,.gm-file-R{color:var(--dsw-alias-state-warn-primary)}
.gm-file-path{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace)}
.gm-file-open{border:0;background:0 0;padding:0;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}
.gm-file-open:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline}
.gm-file-num,.gm-file-del{flex:none;font-variant-numeric:tabular-nums;font-size:11px}
.gm-file-num{color:var(--dsw-alias-state-success-primary)}
.gm-file-del{color:var(--dsw-alias-state-error-primary)}
.gm-status{padding:28px 20px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.7}
.gm-status-error{color:var(--dsw-alias-state-error-primary)}
.gm-confirm{flex:none;display:flex;align-items:center;gap:10px;padding:8px 20px;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:12px}
.gm-confirm-text{flex:auto;min-width:0;color:var(--dsw-alias-label-secondary);line-height:1.5}
.gm-confirm-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent)}
.gm-confirm-error .gm-confirm-text{color:var(--dsw-alias-state-error-primary)}
.gm-retry{margin-left:10px;font:inherit;font-size:11px;padding:1px 8px;border-radius:3px;border:.5px solid var(--dsw-alias-border-l1);background:0 0;color:var(--dsw-alias-brand-primary);cursor:pointer}
.gm-retry:hover{border-color:var(--dsw-alias-brand-primary)}
.gm-load-more{display:flex;justify-content:center;padding:12px 20px 20px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.gm-load-more-btn{font:inherit;font-size:12px;padding:4px 16px;border-radius:4px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-brand-primary);cursor:pointer}
.gm-load-more-btn:hover{border-color:var(--dsw-alias-brand-primary)}
.gm-load-more-btn:disabled{cursor:default;opacity:.6}
.gm-mode{flex:none;display:inline-flex;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.gm-mode-btn{border:0;background:0 0;font:inherit;font-size:12px;color:var(--dsw-alias-label-secondary);padding:4px 11px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;transition:background .12s ease,color .12s ease}
.gm-mode-btn+.gm-mode-btn{border-left:.5px solid var(--dsw-alias-border-l1)}
.gm-mode-btn:hover{color:var(--dsw-alias-label-primary)}
.gm-mode-btn[aria-selected=true]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 15%,transparent);color:var(--dsw-alias-label-primary);font-weight:600}
.gm-mode-btn:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-mode-badge{font-size:10px;line-height:1.5;padding:0 5px;border-radius:3px;border:.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);color:var(--dsw-alias-brand-primary);font-variant-numeric:tabular-nums}
.gm-summary{gap:8px;flex-wrap:wrap}
.gm-summary-part+.gm-summary-part::before{content:'·';margin-right:8px;opacity:.45}
.gm-summary-link{border:0;background:0 0;padding:0;font:inherit;font-size:12px;cursor:pointer;color:var(--dsw-alias-state-warn-primary);text-decoration:underline;text-decoration-style:dashed;text-underline-offset:3px}
.gm-summary-link:hover{color:var(--dsw-alias-label-primary)}
.gm-summary-link:focus-visible{outline:none;border-radius:2px;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-skipped-detail{flex-basis:100%;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);padding:6px 10px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);background:var(--dsw-alias-bg-layer-1)}
.gm-grow{flex:auto;min-width:0}
.gm-changes{padding:4px 16px 24px}
.gm-wt-repo{margin:6px 0 2px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;overflow:hidden;background:var(--dsw-alias-bg-base)}
.gm-wt-head{display:flex;align-items:center;gap:8px;padding:6px 12px;cursor:pointer;outline:none;user-select:none;background:var(--dsw-alias-bg-layer-1)}
.gm-wt-head:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-wt-repo-clean .gm-wt-head{background:var(--dsw-alias-bg-base);padding-top:7px;padding-bottom:7px}
.gm-wt-repo-clean .gm-wt-head:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-wt-head:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-wt-name{flex:none;max-width:240px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gm-wt-track{flex:none;display:inline-flex;gap:4px;font-size:10px;font-variant-numeric:tabular-nums}
.gm-wt-files{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gm-wt-clean-tag{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.78}
.gm-wt-sep{flex:none;color:var(--dsw-alias-border-l2);font-size:11px;user-select:none}
.gm-wt-group{border-top:.5px solid var(--dsw-alias-border-l1)}
.gm-wt-group-title{display:flex;align-items:center;gap:6px;padding:4px 12px 3px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.gm-wt-group-count{flex:none;font-size:10px;line-height:1.5;padding:0 5px;border-radius:3px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);font-variant-numeric:tabular-nums}
.gm-wt-row{display:flex;align-items:baseline;gap:8px;padding:3px 12px 3px 24px;outline:none;cursor:pointer}
.gm-wt-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-wt-row:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-wt-row-disabled{cursor:default;opacity:.55}
.gm-wt-row-disabled:hover{background:0 0}
.gm-wt-status{flex:none;width:16px;text-align:center;font-weight:600;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace)}
.gm-wt-status-A{color:var(--dsw-alias-state-success-primary)}
.gm-wt-status-D{color:var(--dsw-alias-state-error-primary)}
.gm-wt-status-M,.gm-wt-status-R,.gm-wt-status-U{color:var(--dsw-alias-state-warn-primary)}
.gm-wt-path{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:11px}
.gm-wt-dir{color:var(--dsw-alias-label-secondary);opacity:.85}
.gm-wt-file{color:inherit}
.gm-wt-counts{flex:none;margin-left:auto;padding-left:8px;display:inline-flex;gap:6px;font-variant-numeric:tabular-nums;font-size:11px}
.gm-wt-add{color:var(--dsw-alias-state-success-primary)}
.gm-wt-del{color:var(--dsw-alias-state-error-primary)}
.gm-wt-bin{color:var(--dsw-alias-label-secondary)}
.gm-wt-empty{padding:24px 20px;color:var(--dsw-alias-label-secondary)}
.gm-wt-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}
.gm-wt-error .gm-wt-head{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent)}
.gm-wt-error .gm-wt-name{color:var(--dsw-alias-state-error-primary)}
.gm-wt-error-msg{padding:4px 12px 6px;font-size:11px;color:var(--dsw-alias-state-error-primary);word-break:break-word}
.gm-wt-note{padding:4px 12px 6px;font-size:11px;color:var(--dsw-alias-state-warn-primary)}
.gm-wt-note-clean{padding:6px 12px 8px 28px;font-size:12px;color:var(--dsw-alias-label-secondary);border-top:.5px solid var(--dsw-alias-border-l1)}
.gm-summary-filtered{min-width:76px;text-align:right;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
/* The Git log tab is a full-surface inspection view: while it is mounted the
   conversation composer is hidden so the timeline can use the whole height. The
   style tag lives inside this view, so it disappears when the user switches back
   to Chat or Trajectory. :has() keeps the rules scoped to the conversation that
   actually contains this view, so a second pane is never affected. */
[data-conversation-scroll]:has(.gm-root)>*:first-child,
[data-conversation-scroll]:has(.gm-root)>*:first-child>*:first-child{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
[data-conversation-scroll]:has(.gm-root) [data-composer-seat]{display:none!important}
@media (max-width:900px){.gm-author{display:none}}
@media (max-width:700px){.gm-branch{max-width:150px}.gm-refs{display:none}}
`

/** Right-sidebar diff tab stylesheet. */
export const DIFF_STYLE = `
.gd-root{height:100%;min-height:0;display:flex;flex-direction:column;color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.5;box-sizing:border-box}
.gd-head{flex:none;display:flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-bottom:.5px solid var(--dsw-alias-border-l3)}
.gd-name{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.gd-add{flex:none;color:var(--dsw-alias-file-diff-added-marker);font-variant-numeric:tabular-nums}
.gd-del{flex:none;color:var(--dsw-alias-file-diff-deleted-marker);font-variant-numeric:tabular-nums}
.gd-body{flex:auto;min-height:0;overflow:auto;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:12px;line-height:22px;padding:8px 0 16px}
.gd-hunk{color:var(--dsw-alias-label-tertiary);padding:4px 12px;white-space:pre;overflow:hidden;text-overflow:ellipsis;margin-top:6px}
.gd-gap{padding:2px 12px;color:var(--dsw-alias-label-tertiary);font-size:11px;text-align:center}
.gd-row{display:flex;white-space:pre;min-height:22px}
.gd-num{flex:none;width:46px;text-align:right;padding-right:8px;color:var(--dsw-alias-label-tertiary);user-select:none}
.gd-sign{flex:none;width:14px;text-align:center;user-select:none}
.gd-text{flex:auto;min-width:0;padding-right:12px;white-space:pre-wrap;word-break:break-all}
.gd-context-row .gd-text{color:var(--dsw-alias-label-secondary)}
.gd-add-row{background:var(--dsw-alias-file-diff-added-bg);--gd-gutter:var(--dsw-alias-file-diff-added-gutter);--gd-marker:var(--dsw-alias-file-diff-added-marker)}
.gd-del-row{background:var(--dsw-alias-file-diff-deleted-bg);--gd-gutter:var(--dsw-alias-file-diff-deleted-gutter);--gd-marker:var(--dsw-alias-file-diff-deleted-marker)}
.gd-add-row .gd-num,.gd-del-row .gd-num{background:var(--gd-gutter);color:var(--gd-marker);box-shadow:inset 3px 0 0 var(--gd-marker)}
.gd-add-row .gd-sign,.gd-del-row .gd-sign{color:var(--gd-marker)}
.gd-status{padding:14px 12px;color:var(--dsw-alias-label-secondary);font-size:12px}
.gd-error{color:var(--dsw-alias-state-error-primary)}
.gd-scope{flex:none;font-size:10px;line-height:1.6;padding:0 6px;border-radius:3px;border:.5px solid var(--dsw-alias-border-l3);color:var(--dsw-alias-label-secondary);white-space:nowrap}
`
