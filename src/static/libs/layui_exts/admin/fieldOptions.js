layui.define(['jquery', 'layer', 'form'], function (exports) {
    var $ = layui.jquery;
    var layer = layui.layer;
    var form = layui.form;
    var MODULE = 'fieldOptions';

    function getPath(obj, path) {
        if (!path) return obj;
        return String(path).split('.').reduce(function (o, k) {
            return o && typeof o === 'object' ? o[k] : undefined;
        }, obj);
    }

    function setPath(obj, path, value) {
        var keys = String(path).split('.');
        var cur = obj;
        for (var i = 0; i < keys.length - 1; i++) {
            var key = keys[i];
            if (!cur[key] || typeof cur[key] !== 'object') cur[key] = {};
            cur = cur[key];
        }
        cur[keys[keys.length - 1]] = value;
    }

    function clone(obj) {
        return JSON.parse(JSON.stringify(obj || {}));
    }

    function esc(value) {
        return $('<div>').text(value === undefined || value === null ? '' : String(value)).html();
    }

    function getVal(name) {
        var el = $('[data-opt="' + name + '"]');
        if (!el.length) return undefined;
        return el.val();
    }

    function setVal(name, value) {
        var el = $('[data-opt="' + name + '"]');
        if (!el.length) return;
        el.val(value === undefined || value === null ? '' : String(value));
    }

    function boolValue(value, defaultValue) {
        if (value === undefined || value === null || value === '') return defaultValue;
        if (typeof value === 'boolean') return value;
        var v = String(value).toLowerCase();
        return v === '1' || v === 'true' || v === 'yes';
    }

    function numberValue(value, defaultValue) {
        if (value === undefined || value === null || value === '') return defaultValue;
        var n = parseInt(value, 10);
        return isNaN(n) ? defaultValue : n;
    }

    function jsonValue(text, label, defaultValue) {
        var raw = $.trim(text || '');
        if (raw === '') return defaultValue;
        try {
            return JSON.parse(raw);
        } catch (e) {
            throw new Error(label + ' 不是合法 JSON');
        }
    }

    function renderWhere(target, where) {
        var box = $('[data-where="' + target + '"]');
        box.empty();
        $.each(where || {}, function (key, value) {
            addWhereRow(target, key, value);
        });
    }

    function addWhereRow(target, key, value) {
        var html = '<div class="field-options-row">' +
            '<input class="layui-input" data-where-key placeholder="字段名" value="' + esc(key) + '">' +
            '<input class="layui-input" data-where-value placeholder="值" value="' + esc(value) + '">' +
            '<div class="field-options-actions"><button type="button" class="layui-btn layui-btn-xs layui-btn-danger" data-action="del-row">删除</button></div>' +
            '</div>';
        $('[data-where="' + target + '"]').append(html);
    }

    function readWhere(target) {
        var result = {};
        $('[data-where="' + target + '"] .field-options-row').each(function () {
            var key = $.trim($(this).find('[data-where-key]').val() || '');
            if (key === '') return;
            var value = $(this).find('[data-where-value]').val();
            result[key] = value === undefined ? '' : value;
        });
        return result;
    }

    function renderSubfields(fields) {
        var tbody = $('[data-subfields]');
        tbody.empty();
        $.each(fields || [], function (_, item) {
            tbody.append(subfieldRow(item || {}));
        });
    }

    function subfieldRow(item) {
        var types = ['text', 'textarea', 'number', 'select', 'date', 'switchs'];
        var options = '';
        $.each(types, function (_, type) {
            options += '<option value="' + type + '"' + (item.type === type ? ' selected' : '') + '>' + type + '</option>';
        });
        var required = boolValue(item.required, false) ? '1' : '0';
        var extraKey = item.type === 'select' ? '选项 JSON' : '帮助文字';
        var extraVal = item.type === 'select'
            ? (Array.isArray(item.options) ? JSON.stringify(item.options) : (item.options ? JSON.stringify(item.options) : ''))
            : (item.help || '');
        return '<tr>' +
            '<td><input class="layui-input" data-sf="name" value="' + esc(item.name) + '"></td>' +
            '<td><input class="layui-input" data-sf="label" value="' + esc(item.label) + '"></td>' +
            '<td><select data-sf="type">' + options + '</select></td>' +
            '<td><input class="layui-input" data-sf="width" value="' + esc(item.width) + '"></td>' +
            '<td><input class="layui-input" data-sf="placeholder" value="' + esc(item.placeholder) + '"></td>' +
            '<td><input class="layui-input" data-sf="default" value="' + esc(item.default) + '"></td>' +
            '<td><select data-sf="required"><option value="0"' + (required === '0' ? ' selected' : '') + '>否</option><option value="1"' + (required === '1' ? ' selected' : '') + '>是</option></select></td>' +
            '<td><textarea class="layui-textarea" data-sf="extra" placeholder="' + esc(extraKey) + '">' + esc(extraVal) + '</textarea></td>' +
            '<td><div class="field-options-actions"><button type="button" class="layui-btn layui-btn-xs" data-action="sf-up">上移</button>' +
            '<button type="button" class="layui-btn layui-btn-xs" data-action="sf-down">下移</button>' +
            '<button type="button" class="layui-btn layui-btn-xs layui-btn-danger" data-action="del-row">删除</button></div></td>' +
            '</tr>';
    }

    function readSubfields() {
        var result = [];
        $('[data-subfields] tr').each(function () {
            var $row = $(this);
            var item = {};
            $.each(['name', 'label', 'type', 'width', 'placeholder', 'default'], function (_, key) {
                var v = $.trim($row.find('[data-sf="' + key + '"]').val() || '');
                if (v !== '') item[key] = v;
            });
            if (!item.name) return;
            if (item.width !== undefined) item.width = numberValue(item.width, undefined);
            var required = $row.find('[data-sf="required"]').val();
            item.required = required === '1';
            var extra = $row.find('[data-sf="extra"]').val() || '';
            if (item.type === 'select') {
                item.options = jsonValue(extra, '子字段选项', []);
            } else if ($.trim(extra) !== '') {
                item.help = extra;
            }
            result.push(item);
        });
        return result;
    }

    var fieldOptions = {
        state: null,

        render: function () {
            var bootEl = document.getElementById('field-options-boot');
            if (!bootEl) return;
            var boot = JSON.parse(bootEl.getAttribute('data-boot') || '{}');
            var state = {boot: boot, original: {}, mode: 'visual'};
            try {
                if (boot.options) {
                    var parsed = JSON.parse(boot.options);
                    state.original = Array.isArray(parsed) ? {fields: parsed} : parsed;
                }
            } catch (e) {
                state.mode = 'source';
            }
            this.state = state;
            this.fill(state);
            this.bind(state);
            form.render(null, 'field-options-form');
            this.applyMode(state);
        },

        fill: function (state) {
            var o = state.original || {};
            if (state.boot.type === 'cascade') {
                setVal('source.type', getPath(o, 'source.type') || (o.data ? 'array' : 'table'));
                setVal('table', getPath(o, 'table') || '');
                setVal('value', getPath(o, 'value') || 'id');
                setVal('label', getPath(o, 'label') || 'title');
                setVal('pid', getPath(o, 'pid') || 'pid');
                setVal('root', getPath(o, 'root') || 0);
                setVal('levels', getPath(o, 'levels') || 3);
                setVal('limit', getPath(o, 'limit') || 2000);
                setVal('labels', Array.isArray(o.labels) ? JSON.stringify(o.labels) : (o.labels || ''));
                setVal('placeholder', Array.isArray(o.placeholder) ? JSON.stringify(o.placeholder) : (o.placeholder || ''));
                setVal('separator', getPath(o, 'separator') || ' / ');
                setVal('order', getPath(o, 'order') || '');
                setVal('filterable', boolValue(o.filterable, true) ? '1' : '0');
                setVal('showAllLevels', boolValue(o.showAllLevels, true) ? '1' : '0');
                setVal('clearable', boolValue(o.clearable, true) ? '1' : '0');
                renderWhere('cascade', getPath(o, 'where'));
                setVal('data', JSON.stringify(o.data || getPath(o, 'source.data') || [], null, 2));
            } else if (state.boot.type === 'json') {
                setVal('columns', o.columns || 3);
                renderSubfields(o.fields || []);
            } else if (state.boot.type === 'xmselect') {
                setVal('mode', o.mode || 'local');
                setVal('source.type', getPath(o, 'source.type') || (getPath(o, 'source.data') ? 'array' : 'table'));
                setVal('source.table', getPath(o, 'source.table') || '');
                setVal('source.value', getPath(o, 'source.value') || 'id');
                setVal('source.label', getPath(o, 'source.label') || 'title');
                setVal('source.search', getPath(o, 'source.search') || '');
                setVal('source.order', getPath(o, 'source.order') || '');
                setVal('source.limit', getPath(o, 'source.limit') || 2000);
                setVal('prop.name', getPath(o, 'prop.name') || '');
                setVal('prop.value', getPath(o, 'prop.value') || '');
                setVal('searchUrl', o.searchUrl || '');
                setVal('pageSize', o.pageSize || 20);
                setVal('minKeywordLength', o.minKeywordLength || 0);
                setVal('radio', boolValue(o.radio, false) ? '1' : '0');
                setVal('multiple', boolValue(o.multiple, true) ? '1' : '0');
                setVal('autoAdd', boolValue(o.autoAdd, false) ? '1' : '0');
                setVal('showToolbar', boolValue(o.showToolbar, true) ? '1' : '0');
                setVal('empty', o.empty || '');
                renderWhere('xmselect', getPath(o, 'source.where'));
                setVal('source.data', JSON.stringify(o.data || getPath(o, 'source.data') || {}, null, 2));
            }
            setVal('__source', JSON.stringify(o, null, 2));
            form.render(null, 'field-options-form');
        },

        build: function (state) {
            var o = clone(state.original);
            if (state.boot.type === 'cascade') {
                setPath(o, 'source.type', getVal('source.type') || 'table');
                setPath(o, 'table', getVal('table') || '');
                setPath(o, 'value', getVal('value') || 'id');
                setPath(o, 'label', getVal('label') || 'title');
                setPath(o, 'pid', getVal('pid') || 'pid');
                setPath(o, 'root', getVal('root') || 0);
                setPath(o, 'levels', numberValue(getVal('levels'), 3));
                setPath(o, 'limit', numberValue(getVal('limit'), 2000));
                setPath(o, 'labels', jsonValue(getVal('labels'), '层级标签', []));
                setPath(o, 'placeholder', jsonValue(getVal('placeholder'), '占位文案', []));
                setPath(o, 'separator', getVal('separator') || ' / ');
                setPath(o, 'order', getVal('order') || '');
                setPath(o, 'filterable', boolValue(getVal('filterable'), true));
                setPath(o, 'showAllLevels', boolValue(getVal('showAllLevels'), true));
                setPath(o, 'clearable', boolValue(getVal('clearable'), true));
                setPath(o, 'where', readWhere('cascade'));
                o.data = jsonValue(getVal('data'), '静态数据', []);
            } else if (state.boot.type === 'json') {
                o.columns = numberValue(getVal('columns'), 3);
                o.fields = readSubfields();
            } else if (state.boot.type === 'xmselect') {
                delete o.remoteSearch;
                setPath(o, 'mode', getVal('mode') || 'local');
                setPath(o, 'source.type', getVal('source.type') || 'table');
                setPath(o, 'source.table', getVal('source.table') || '');
                setPath(o, 'source.value', getVal('source.value') || 'id');
                setPath(o, 'source.label', getVal('source.label') || 'title');
                setPath(o, 'source.search', getVal('source.search') || '');
                setPath(o, 'source.order', getVal('source.order') || '');
                setPath(o, 'source.limit', numberValue(getVal('source.limit'), 2000));
                setPath(o, 'source.where', readWhere('xmselect'));
                setPath(o, 'prop.name', getVal('prop.name') || '');
                setPath(o, 'prop.value', getVal('prop.value') || '');
                setPath(o, 'searchUrl', getVal('searchUrl') || '');
                setPath(o, 'pageSize', numberValue(getVal('pageSize'), 20));
                setPath(o, 'minKeywordLength', numberValue(getVal('minKeywordLength'), 0));
                setPath(o, 'radio', boolValue(getVal('radio'), false));
                setPath(o, 'multiple', boolValue(getVal('multiple'), true));
                setPath(o, 'autoAdd', boolValue(getVal('autoAdd'), false));
                setPath(o, 'showToolbar', boolValue(getVal('showToolbar'), true));
                setPath(o, 'empty', getVal('empty') || '');
                o.data = jsonValue(getVal('source.data'), '静态数据', {});
            }
            return o;
        },

        applyMode: function (state) {
            $('[data-mode]').removeClass('layui-btn-normal').addClass('layui-btn-primary');
            $('[data-mode="' + state.mode + '"]').removeClass('layui-btn-primary').addClass('layui-btn-normal');
            $('.field-options-panel').removeClass('layui-show');
            var panel = state.mode === 'source' ? 'source' : state.boot.type;
            $('[data-panel="' + panel + '"]').addClass('layui-show');
            if (state.mode === 'source') setVal('__source', JSON.stringify(this.build(state), null, 2));
            form.render(null, 'field-options-form');
        },

        bind: function (state) {
            var that = this;

            $('[data-mode]').on('click', function () {
                var mode = $(this).data('mode');
                if (mode === state.mode) return;
                if (mode === 'source') {
                    try {
                        state.original = that.build(state);
                        setVal('__source', JSON.stringify(state.original, null, 2));
                    } catch (e) {
                        layer.msg(e.message, {icon: 2});
                        return;
                    }
                } else {
                    try {
                        state.original = JSON.parse(getVal('__source') || '{}');
                        that.fill(state);
                    } catch (e) {
                        layer.msg('源码不是合法 JSON：' + e.message, {icon: 2});
                        return;
                    }
                }
                state.mode = mode;
                that.applyMode(state);
            });

            $('[data-action="add-where"]').on('click', function () {
                addWhereRow($(this).data('target'), '', '');
            });

            $('[data-action="add-subfield"]').on('click', function () {
                $('[data-subfields]').append(subfieldRow({type: 'text', width: 6}));
                form.render(null, 'field-options-form');
            });

            $('#field-options-page').on('click', '[data-action="del-row"]', function () {
                $(this).closest('.field-options-row, tr').remove();
            });

            $('#field-options-page').on('click', '[data-action="sf-up"]', function () {
                var $row = $(this).closest('tr');
                $row.prev('tr').before($row);
            });

            $('#field-options-page').on('click', '[data-action="sf-down"]', function () {
                var $row = $(this).closest('tr');
                $row.next('tr').after($row);
            });

            $('[data-action="save"]').on('click', function () {
                var options;
                try {
                    if (state.mode === 'source') {
                        options = getVal('__source') || '';
                        JSON.parse(options);
                    } else {
                        options = JSON.stringify(that.build(state), null, 2);
                    }
                } catch (e) {
                    layer.msg(e.message, {icon: 2});
                    return;
                }
                var load = layer.load(2);
                $.ajax({
                    url: state.boot.saveUrl,
                    type: 'POST',
                    data: {id: state.boot.id, options: options},
                    success: function (res) {
                        layer.close(load);
                        if (res && res.code === 1) {
                            layer.msg('保存成功');
                        } else {
                            layer.alert((res && res.msg) || '保存失败');
                        }
                    },
                    error: function () {
                        layer.close(load);
                        layer.alert('保存失败，请检查网络或登录状态');
                    }
                });
            });
        }
    };

    // 全局入口：字段列表的「配置」按钮
    fieldOptions.bindGlobal = function () {
        if ($.data(document, 'fieldOptionsBound')) return;
        $.data(document, 'fieldOptionsBound', true);
        // layui 表格的 tool 事件会阻止冒泡，这里用捕获阶段监听
        document.addEventListener('click', function (e) {
            var target = e.target;
            var button = target && target.closest ? target.closest('button[lay-event="configOptions"]') : null;
            if (!button) return;
            var url = button.getAttribute('data-config-url') || '';
            var match = url.match(/[?&]id=(\d+)/) || url.match(/\/id\/(\d+)(?:\.html)?/);
            if (!match) {
                layer.msg('配置地址无效', {icon: 2});
                return;
            }
            var id = match[1];
            layui.use(['layTabs'], function () {
                layui.layTabs.add({
                    id: 'field-options-' + id,
                    title: '字段参数配置',
                    url: url,
                    closable: true
                });
            });
        }, true);
    };

    fieldOptions.bindGlobal();
    exports(MODULE, fieldOptions);
});
