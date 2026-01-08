
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- UI & Main Logic ---

let scene, camera, renderer, controls;
let containerMesh;
let boxMeshes = [];
let raycaster, mouse;
let tooltip;

function setupAuth() {
    const token = localStorage.getItem('authToken');
    const overlay = document.getElementById('login-overlay');
    if (token) {
        overlay.style.display = 'none';
    } else {
        overlay.style.display = 'flex';
    }

    const loginBtn = document.getElementById('login-btn');
    if (loginBtn) {
        loginBtn.addEventListener('click', async () => {
            const user = document.getElementById('login-user').value;
            const pass = document.getElementById('login-pass').value;
            const errorMsg = document.getElementById('login-error');
            
            try {
                const res = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: user, password: pass })
                });
                const data = await res.json();
                
                if (data.success) {
                    localStorage.setItem('authToken', data.token);
                    overlay.style.display = 'none';
                    errorMsg.style.display = 'none';
                } else {
                    errorMsg.innerText = '用户名或密码错误';
                    errorMsg.style.display = 'block';
                }
            } catch (e) {
                console.error(e);
                errorMsg.innerText = '登录请求失败';
                errorMsg.style.display = 'block';
            }
        });
    }
}

function init() {
    setupAuth();
    // Scene Setup
    const container = document.getElementById('canvas-container');
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x222222);

    // Camera
    camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 5000);
    camera.position.set(200, 200, 200);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    // Raycaster & Tooltip
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();
    tooltip = document.getElementById('tooltip');

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(100, 200, 100);
    scene.add(dirLight);

    // Axes
    const axesHelper = new THREE.AxesHelper(50);
    scene.add(axesHelper);

    // Event Listeners
    window.addEventListener('resize', onWindowResize);
    document.getElementById('add-box-btn').addEventListener('click', () => addBoxType());
    document.getElementById('random-box-btn').addEventListener('click', generateRandomBoxes);
    document.getElementById('calculate-btn').addEventListener('click', calculateAndRender);
    container.addEventListener('mousemove', onMouseMove);
    
    // Add one default box type
    addBoxType();
    
    animate();
}

function generateRandomBoxes() {
    // Clear existing boxes
    const list = document.getElementById('box-list');
    list.innerHTML = '';

    // Generate 3-6 random types
    const typeCount = Math.floor(Math.random() * 4) + 3;
    
    const containerL = parseFloat(document.getElementById('containerL').value) || 100;
    const containerW = parseFloat(document.getElementById('containerW').value) || 100;
    const containerH = parseFloat(document.getElementById('containerH').value) || 100;

    // Max dimension for a box (e.g., 1/2 of container size to ensure fit)
    const maxDim = Math.min(containerL, containerW, containerH) * 0.5;
    const minDim = Math.max(10, maxDim * 0.2);

    for (let i = 0; i < typeCount; i++) {
        // Create random dimensions
        const l = Math.floor(Math.random() * (maxDim - minDim) + minDim);
        const w = Math.floor(Math.random() * (maxDim - minDim) + minDim);
        const h = Math.floor(Math.random() * (maxDim - minDim) + minDim);
        
        // Random quantity (1-10)
        const q = Math.floor(Math.random() * 10) + 1;
        
        // Random priority (1-5)
        const p = Math.floor(Math.random() * 5) + 1;

        addBoxType(l, w, h, q, p);
    }
}

function addBoxType(l, w, h, q, p) {
    const template = document.getElementById('box-template');
    const clone = template.content.cloneNode(true);
    const list = document.getElementById('box-list');
    
    // Setup remove button
    clone.querySelector('.remove-box-btn').addEventListener('click', (e) => {
        e.target.closest('.box-item').remove();
    });
    
    // Set values if provided
    if (l) clone.querySelector('.box-l').value = l;
    if (w) clone.querySelector('.box-w').value = w;
    if (h) clone.querySelector('.box-h').value = h;
    if (q) clone.querySelector('.box-q').value = q;
    if (p) clone.querySelector('.box-p').value = p;
    
    // Random color
    const randomColor = '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0');
    clone.querySelector('.box-color').value = randomColor;

    list.appendChild(clone);
}

function onMouseMove(event) {
    const container = document.getElementById('canvas-container');
    
    // Calculate mouse position in normalized device coordinates (-1 to +1) for both components
    const rect = container.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / container.clientWidth) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / container.clientHeight) * 2 + 1;

    // Raycasting
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(boxMeshes);

    if (intersects.length > 0) {
        const object = intersects[0].object;
        const info = object.userData;
        
        info ? showTooltip(event.clientX, event.clientY, info) : hideTooltip();
    } else {
        hideTooltip();
    }
}

function showTooltip(x, y, info) {
    tooltip.style.display = 'block';
    tooltip.style.left = x + 10 + 'px';
    tooltip.style.top = y + 10 + 'px';
    tooltip.innerHTML = `
        <strong>箱子类型:</strong> ${info.id}<br>
        <strong>尺寸:</strong> ${info.w} x ${info.h} x ${info.d}<br>
        <strong>体积:</strong> ${(info.w * info.h * info.d).toFixed(0)}<br>
        <strong>优先级:</strong> ${info.priority}<br>
        <strong>位置:</strong> (${info.x.toFixed(1)}, ${info.y.toFixed(1)}, ${info.z.toFixed(1)})
    `;
}

function hideTooltip() {
    tooltip.style.display = 'none';
}

function onWindowResize() {
    const container = document.getElementById('canvas-container');
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

async function calculateAndRender() {
    const btn = document.getElementById('calculate-btn');
    const originalText = btn.innerText;
    btn.innerText = '计算中...';
    btn.disabled = true;

    try {
        // 1. Get Container Dimensions
        const cL = parseFloat(document.getElementById('containerL').value);
        const cW = parseFloat(document.getElementById('containerW').value);
        const cH = parseFloat(document.getElementById('containerH').value);
        const maxStackH = parseFloat(document.getElementById('maxStackingH').value) || cH;

        // 2. Get Boxes
        const boxItems = document.querySelectorAll('.box-item');
        let allBoxes = [];
        let boxTypeId = 0;

        boxItems.forEach(item => {
            const bl = parseFloat(item.querySelector('.box-l').value);
            const bw = parseFloat(item.querySelector('.box-w').value);
            const bh = parseFloat(item.querySelector('.box-h').value);
            const qty = parseInt(item.querySelector('.box-q').value);
            const prio = parseFloat(item.querySelector('.box-p').value) || 1;
            const color = item.querySelector('.box-color').value;

            for (let i = 0; i < qty; i++) {
                // Construct plain object
                allBoxes.push({
                    w: bl, 
                    h: bh, 
                    d: bw, 
                    id: `type_${boxTypeId}`, 
                    color: color, 
                    priority: prio
                });
            }
            boxTypeId++;
        });

        // 3. Clear Scene
        clearScene();

        // 4. Draw Container
        drawContainer(cL, cH, cW);

        // 5. Call API
        const token = localStorage.getItem('authToken');
        const headers = {
            'Content-Type': 'application/json'
        };
        if (token) {
            headers['Authorization'] = 'Bearer ' + token;
        }

        const response = await fetch('/api/calculate', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
                container: { cL, cW, cH, maxStackH },
                boxes: allBoxes
            })
        });
        
        if (response.status === 401) {
            alert('登录已过期，请刷新页面重新登录');
            localStorage.removeItem('authToken');
            location.reload();
            return;
        }

        if (!response.ok) {
            throw new Error('Calculation failed');
        }

        const data = await response.json();

        // 6. Draw Boxes
        data.placedBoxes.forEach(box => {
            drawBox(box);
        });

        // 7. Update Stats
        updateStats(data.stats.totalVolume, data.placedBoxes, data.unpackedBoxes, allBoxes.length);

    } catch (err) {
        console.error(err);
        alert('计算出错: ' + err.message);
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
}

function clearScene() {
    // Remove old meshes
    if (containerMesh) scene.remove(containerMesh);
    boxMeshes.forEach(mesh => scene.remove(mesh));
    boxMeshes = [];
}

function drawContainer(w, h, d) {
    // Wireframe
    const geometry = new THREE.BoxGeometry(w, h, d);
    const edges = new THREE.EdgesGeometry(geometry);
    const material = new THREE.LineBasicMaterial({ color: 0xffffff });
    containerMesh = new THREE.LineSegments(edges, material);
    
    containerMesh.userData = { w, h, d };
    scene.add(containerMesh);
    
    // Adjust camera to fit
    const maxDim = Math.max(w, h, d);
    camera.position.set(maxDim * 1.5, maxDim * 1.2, maxDim * 1.5);
    controls.target.set(0, 0, 0);
}

function drawBox(box) {
    const geometry = new THREE.BoxGeometry(box.w - 0.5, box.h - 0.5, box.d - 0.5); // Slightly smaller for gap
    const material = new THREE.MeshLambertMaterial({ color: box.color });
    const mesh = new THREE.Mesh(geometry, material);

    // Attach data for tooltip
    mesh.userData = {
        id: box.id,
        w: box.w,
        h: box.h,
        d: box.d,
        x: box.x,
        y: box.y,
        z: box.z,
        priority: box.priority
    };

    // Add Edges
    const edgesGeo = new THREE.EdgesGeometry(geometry);
    const edgesMat = new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 });
    const edges = new THREE.LineSegments(edgesGeo, edgesMat);
    mesh.add(edges);

    // Calculate visual position based on packing position + centering offset
    // Packing: 0..W
    // Visual Center: 0
    // Offset = -ContainerW / 2
    
    const cw = containerMesh.userData.w;
    const ch = containerMesh.userData.h;
    const cd = containerMesh.userData.d;

    // Box center in packing coords:
    const bx = box.x + box.w / 2;
    const by = box.y + box.h / 2;
    const bz = box.z + box.d / 2;

    // Visual coords:
    mesh.position.set(
        bx - cw / 2,
        by - ch / 2,
        bz - cd / 2
    );

    scene.add(mesh);
    boxMeshes.push(mesh);
}

function updateStats(totalVolume, placedBoxes, unpackedBoxes, totalCount) {
    document.getElementById('stats-panel').style.display = 'block';
    
    let usedVolume = 0;
    // Helper helper for volume
    const getVol = b => b.w * b.h * b.d;
    placedBoxes.forEach(b => usedVolume += getVol(b));
    
    const rate = (usedVolume / totalVolume * 100).toFixed(2);
    document.getElementById('occupancy-rate').innerText = `${rate}%`;
    document.getElementById('packed-count').innerText = placedBoxes.length;
    document.getElementById('total-count').innerText = totalCount;
    document.getElementById('remaining-volume').innerText = (totalVolume - usedVolume).toFixed(0);

    // Render detailed stats
    renderDetails(placedBoxes, unpackedBoxes);
}

function renderDetails(placed, unpacked) {
    const container = document.getElementById('packed-details');
    container.innerHTML = '<h3>装箱详情</h3>';
    
    // Group by ID (Type)
    const stats = {};
    
    // Process placed
    placed.forEach(b => {
        if (!stats[b.id]) stats[b.id] = { total: 0, placed: 0, unpacked: 0, dim: `${b.w}x${b.h}x${b.d}`, color: b.color };
        stats[b.id].total++;
        stats[b.id].placed++;
        // Dimensions might change due to rotation, so we might want to store original dim or just current
        // For rotated boxes, the logical ID represents the group. 
    });

    // Process unpacked
    unpacked.forEach(b => {
        if (!stats[b.id]) stats[b.id] = { total: 0, placed: 0, unpacked: 0, dim: `${b.w}x${b.h}x${b.d}`, color: b.color };
        stats[b.id].total++;
        stats[b.id].unpacked++;
    });

    let html = '<ul class="stat-list">';
    for (const [id, info] of Object.entries(stats)) {
        // Find a nicer name if possible, or just use ID
        // Parse ID "type_0" -> "类型 1"
        const typeIndex = parseInt(id.split('_')[1]) + 1;
        
        html += `
            <li style="border-left: 4px solid ${info.color}">
                <div class="stat-header">
                    <span class="stat-name">类型 ${typeIndex}</span>
                    <span class="stat-badge ${info.unpacked > 0 ? 'warning' : 'success'}">
                        ${info.placed} / ${info.total}
                    </span>
                </div>
                <div class="stat-info">
                    未装入: <strong>${info.unpacked}</strong>
                </div>
            </li>
        `;
    }
    html += '</ul>';
    container.innerHTML += html;
}

init();
