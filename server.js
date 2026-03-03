const http = require('http');
const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(process.cwd(), 'database.json');
const PORT = 3000;

// 读取数据库
function readDB() {
    if (!fs.existsSync(DB_FILE)) {
        fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], posts: [], replies: [] }));
    }
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

// 写入数据库
function writeDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// 生成momo名字
function getMomoName(users) {
    return 'momo' + (users.length + 1);
}

// 服务器
const server = http.createServer((req, res) => {
    // CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.end();
        return;
    }

    const url = req.url;

    // API: 登录/注册
    if (url === '/api/login' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const { phone, password } = JSON.parse(body);
                const db = readDB();
                let user = db.users.find(u => u.phone === phone);
                
                if (!user) {
                    user = {
                        id: Date.now(),
                        phone: phone,
                        password: password,
                        name: getMomoName(db.users),
                        createdAt: new Date().toISOString()
                    };
                    db.users.push(user);
                    writeDB(db);
                } else if (user.password !== password) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: '密码错误' }));
                    return;
                }
                
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ 
                    success: true, 
                    user: { id: user.id, name: user.name }
                }));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: '请求格式错误' }));
            }
        });
        return;
    }

    // API: 获取帖子列表
    if (url === '/api/posts' && req.method === 'GET') {
        const db = readDB();
        const posts = db.posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(posts));
        return;
    }

    // API: 发布帖子
    if (url === '/api/posts' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const { title, content, userId, userName } = JSON.parse(body);
                const db = readDB();
                
                const post = {
                    id: Date.now(),
                    title: title,
                    content: content,
                    userId: userId,
                    userName: userName,
                    createdAt: new Date().toISOString(),
                    views: 0
                };
                
                db.posts.push(post);
                writeDB(db);
                
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, postId: post.id }));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: '发布失败' }));
            }
        });
        return;
    }

    // API: 获取单个帖子
    if (url.startsWith('/api/posts/') && req.method === 'GET') {
        const postId = parseInt(url.split('/')[3]);
        const db = readDB();
        const post = db.posts.find(p => p.id === postId);
        
        if (!post) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: '帖子不存在' }));
            return;
        }
        
        post.views++;
        writeDB(db);
        
        const replies = db.replies.filter(r => r.postId === postId);
        
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ...post, replies }));
        return;
    }

    // API: 发表评论
    if (url === '/api/replies' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                const { postId, content, userId, userName } = JSON.parse(body);
                const db = readDB();
                
                const reply = {
                    id: Date.now(),
                    postId: postId,
                    content: content,
                    userId: userId,
                    userName: userName,
                    createdAt: new Date().toISOString()
                };
                
                db.replies.push(reply);
                writeDB(db);
                
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true }));
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: '评论失败' }));
            }
        });
        return;
    }

    // API: 搜索
    if (url.startsWith('/api/search') && req.method === 'GET') {
        const keyword = decodeURIComponent(url.split('keyword=')[1] || '');
        const db = readDB();
        const posts = db.posts.filter(p => 
            p.title.includes(keyword) || p.content.includes(keyword)
        ).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(posts));
        return;
    }

    // 静态文件服务
    let pathname = url;
    if (pathname === '/') {
        pathname = '/index.html';
    }
    
    // 关键修复：移除查询参数，使用 process.cwd()
    pathname = pathname.split('?')[0];
    const filePath = path.join(process.cwd(), 'public', pathname);
    
    const ext = path.extname(filePath);
    const contentType = {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8'
    }[ext] || 'text/plain';

    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(404);
            res.end('Not Found');
            return;
        }
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
    });
});

server.listen(PORT, () => {
    console.log('服务器运行在 http://localhost:' + PORT);
});