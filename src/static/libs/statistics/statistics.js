/**
 * 统计服务初始化（UMD）
 * 用法：new AutoInitService(window.XZ.statistics).init();
 *
 * 配置项：
 *   baiduTongji / ToutiaoPush / w51Tongji / lingQue / clarity : 各平台的 key
 *   baiduPush        : 是否启用百度普通收录推送，默认 true
 *   pushDetailOnly   : 是否只在内容详情页推送（头条/百度），默认 true
 *
 * 页面类型判断基于 URL：/{module}/{数字id}.html 视为详情页。
 */
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], function () {
            return factory(root);
        });
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        root.AutoInitService = factory(root);
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    var DETAIL_PATH = /\/(?:article|astro|calendar|chaxun|jiemeng|lingqian|mingzi|miyu|poetry|shengri|shengxiao|tools|words|xhy)\/\d+\.html(?:[?#].*)?$/;
    var inserted = {};

    function insertScript(src, id) {
        var token = id || src;
        if (inserted[token] || (id && document.getElementById(id))) {
            return false;
        }
        inserted[token] = true;

        var el = document.createElement('script');
        el.src = src;
        if (id) {
            el.id = id;
        }
        var first = document.getElementsByTagName('script')[0];
        (first && first.parentNode ? first.parentNode : document.head).insertBefore(el, first);
        return true;
    }

    function whenReady(fn) {
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            fn();
        } else {
            root.addEventListener('load', fn, {once: true});
        }
    }

    function isDetailPage() {
        return DETAIL_PATH.test(root.location ? root.location.pathname : '');
    }

    function AutoInitService(config) {
        this.config = config || {};
    }

    AutoInitService.prototype.init = function () {
        var c = this.config;
        var detailOnly = c.pushDetailOnly !== false;
        var pushAllowed = !detailOnly || isDetailPage();

        // 百度普通收录：脚本按协议选择，且仅详情页推送
        if (c.baiduPush !== false && pushAllowed) {
            var protocol = root.location && root.location.protocol === 'https:' ? 'https' : 'http';
            var bpSrc = protocol === 'https'
                ? 'https://zz.bdstatic.com/linksubmit/push.js'
                : 'http://push.zhanzhang.baidu.com/push.js';
            insertScript(bpSrc, 'xz_baidu_push');
            root._hmt = root._hmt || [];
        }

        // 头条搜索推送：仅详情页
        if (c.ToutiaoPush && pushAllowed) {
            insertScript('https://lf1-cdn-tos.bytegoofy.com/goofy/ttzz/push.js?' + c.ToutiaoPush, 'ttzz');
        }

        // 百度统计
        if (c.baiduTongji) {
            insertScript('https://hm.baidu.com/hm.js?' + c.baiduTongji, 'xz_baidu_tongji');
        }

        // 51.la 统计：先声明 LA 再插脚本，避免采集漏掉首次事件
        if (c.w51Tongji) {
            root.LA = {ids: [{id: c.w51Tongji, ck: c.w51Tongji, autoTrack: true}]};
            insertScript('https://sdk.51.la/js-sdk-pro.min.js', 'LA_COLLECT');
        }

        // 51.la 性能监控：load 已触发时直接初始化
        if (c.lingQue) {
            insertScript('https://sdk.51.la/perf/js-sdk-perf.min.js', 'lingQueMonitor');
            whenReady(function () {
                var Monitor = root.LingQue && root.LingQue.Monitor;
                if (Monitor && !root.__xzLingQueReady) {
                    root.__xzLingQueReady = true;
                    new Monitor().init({id: c.lingQue, sendSuspicious: true});
                }
            });
        }

        // Microsoft Clarity
        if (c.clarity) {
            root.clarity = root.clarity || function () {
                (root.clarity.q = root.clarity.q || []).push(arguments);
            };
            insertScript('https://www.clarity.ms/tag/' + c.clarity, 'xz_clarity');
        }

        return this;
    };

    AutoInitService.isDetailPage = isDetailPage;
    AutoInitService.version = '1.1.0';

    return AutoInitService;
}));
