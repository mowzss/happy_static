'use strict';

const path = require('path');
const {PassThrough} = require('node:stream');
const gulp = require('gulp');
const {series, parallel, watch} = require('gulp');
const del = require('del');
const less = require('gulp-less');
const sass = require('gulp-sass')(require('sass'));
const cleanCSS = require('gulp-clean-css');
const babel = require('gulp-babel');
const uglify = require('gulp-uglify');
const changed = require('gulp-changed');
const cleanHtml = require('gulp-cleanhtml');

// 生产构建：NODE_ENV=production 或 gulp --prod（后者跨平台，不必依赖 shell 设置环境变量）
const isProduction = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const outputDir = isProduction ? './dist' : './dev';

// watch 防抖：批量改动（如整目录覆盖）时合并为一次构建
const watchDelay = 200;

const paths = {
    static: {
        src: {
            less: ['./src/static/**/*.less', '!./src/static/**/_*.less'],
            sass: ['./src/static/**/*.{scss,sass}', '!./src/static/**/_*.{scss,sass}'],
            css: ['./src/static/**/*.css'],
            scripts: ['./src/static/**/*.js', '!./src/static/**/*.min.js'],
            files: ['./src/static/**/*.{eot,svg,otf,ttf,woff,woff2,json,php,swf,min.js,txt,md,xml}'],
            images: './src/static/**/*.{jpg,jpeg,png,gif}',
            html: './src/static/**/*.{html,tpl}'
        },
        watchSrc: {
            less: ['./src/static/**/*.less'],
            sass: ['./src/static/**/*.{scss,sass}'],
            css: ['./src/static/**/*.css'],
            scripts: ['./src/static/**/*.js'],
            images: './src/static/**/*.{jpg,jpeg,png,gif}',
            files: './src/static/**/*.{eot,svg,otf,ttf,woff,woff2,json,php,swf,min.js,txt,md,xml}',
            html: './src/static/**/*.{html,tpl}'
        },
        dist: `${outputDir}/static`
    },
    template: {
        src: {
            html: './src/view/**/*.html',
            file: './src/view/**/*.{php,js}'
        },
        watchSrc: {
            html: './src/view/**/*.html',
            file: './src/view/**/*.{php,js}'
        },
        dist: `${outputDir}/view`
    }
};

// 生产环境才挂压缩插件；开发环境用透传代替，避免原来"先 dest 再 dest"的重复写盘
function minifyOnProd(stream) {
    return isProduction ? stream : new PassThrough({objectMode: true});
}

// 清理任务
function cleanStatic() {
    return del([paths.static.dist], {force: true});
}

function cleanTemplate() {
    return del([paths.template.dist], {force: true});
}

function clean() {
    return del([paths.static.dist, paths.template.dist], {force: true});
}

// 样式任务
function buildLess() {
    return gulp.src(paths.static.src.less)
        .pipe(less({
            paths: [path.join(__dirname, 'less', 'includes')]
        }))
        .pipe(minifyOnProd(cleanCSS()))
        .pipe(gulp.dest(paths.static.dist));
}

function buildSass() {
    return gulp.src(paths.static.src.sass)
        .pipe(sass.sync().on('error', sass.logError))
        .pipe(minifyOnProd(cleanCSS()))
        .pipe(gulp.dest(paths.static.dist));
}

function buildCss() {
    return gulp.src(paths.static.src.css)
        .pipe(minifyOnProd(cleanCSS()))
        .pipe(gulp.dest(paths.static.dist));
}

// 脚本任务
function buildScripts() {
    return gulp.src(paths.static.src.scripts)
        .pipe(changed(paths.static.dist))
        .pipe(babel())
        .pipe(minifyOnProd(uglify({
            output: {
                comments: function (node, comment) {
                    return /@preserve|@license|@cc_on|^\/*!/.test(comment.value);
                }
            }
        })))
        .pipe(gulp.dest(paths.static.dist));
}

// 纯拷贝任务：gulp 5 起 src 默认按 UTF-8 解码，二进制必须显式 encoding:false，
// 否则图片/字体会被重新编码而损坏（不会报错）
function buildImages() {
    return gulp.src(paths.static.src.images, {encoding: false})
        .pipe(changed(paths.static.dist))
        .pipe(gulp.dest(paths.static.dist));
}

function buildFiles() {
    return gulp.src(paths.static.src.files, {encoding: false})
        .pipe(changed(paths.static.dist))
        .pipe(gulp.dest(paths.static.dist));
}

// 静态目录内的 html/tpl 压缩
function buildStaticHtml() {
    return gulp.src(paths.static.src.html)
        .pipe(changed(paths.static.dist))
        .pipe(cleanHtml())
        .pipe(gulp.dest(paths.static.dist));
}

// 视图模板任务
function buildTemplateHtml() {
    return gulp.src(paths.template.src.html)
        .pipe(changed(paths.template.dist))
        .pipe(cleanHtml())
        .pipe(gulp.dest(paths.template.dist));
}

function buildTemplateFile() {
    return gulp.src(paths.template.src.file)
        .pipe(changed(paths.template.dist))
        .pipe(gulp.dest(paths.template.dist));
}

// 任务组合
const buildStatic = parallel(buildLess, buildSass, buildCss, buildScripts, buildImages, buildFiles, buildStaticHtml);
const buildView = parallel(buildTemplateHtml, buildTemplateFile);
const buildAll = series(clean, parallel(buildStatic, buildView));

// 监听任务
function startWatchers(done) {
    watch(paths.static.watchSrc.less, {delay: watchDelay}, buildLess);
    watch(paths.static.watchSrc.sass, {delay: watchDelay}, buildSass);
    watch(paths.static.watchSrc.css, {delay: watchDelay}, buildCss);
    watch(paths.static.watchSrc.scripts, {delay: watchDelay}, buildScripts);
    watch(paths.static.watchSrc.images, {delay: watchDelay}, buildImages);
    watch(paths.static.watchSrc.files, {delay: watchDelay}, buildFiles);
    watch(paths.static.watchSrc.html, {delay: watchDelay}, buildStaticHtml);
    watch(paths.template.watchSrc.html, {delay: watchDelay}, buildTemplateHtml);
    watch(paths.template.watchSrc.file, {delay: watchDelay}, buildTemplateFile);
    console.log(`Watching for changes (output: ${outputDir}) ...`);
    done();
}

// 默认任务：按是否 --prod 决定输出到 dist 或 dev
exports.default = buildAll;

// 显式构建任务（等价于 default，便于 npm run build / gulp prod 调用）
exports.build = buildAll;
exports.prod = buildAll;

// 开发：全量构建到 dev 后进入监听
exports.dev = series(buildAll, startWatchers);

// 只构建静态资源 / 只构建模板
exports.static = series(cleanStatic, buildStatic);
exports.template = series(cleanTemplate, buildView);

// 只启动监听（不先构建）
exports.watch = startWatchers;

// 清理
exports.clean = clean;