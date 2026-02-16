const syncBtn = document.getElementById('syncBtn');
const emailList = document.getElementById('emailList');
let myChart = null;

// Initialize ECharts with Light Theme (Standard)
function initChart() {
    const chartDom = document.getElementById('mainChart');
    myChart = echarts.init(chartDom, null, { renderer: 'canvas' });

    window.addEventListener('resize', () => {
        myChart.resize();
    });
}

async function fetchData() {
    try {
        const [statsRes, emailsRes] = await Promise.all([
            fetch('/api/stats'),
            fetch('/api/emails')
        ]);

        const stats = await statsRes.json();
        const emails = await emailsRes.json();

        render2DChart(stats.senderStats);
        renderTable(stats.senderStats);
        renderEmailList(emails);
    } catch (error) {
        console.error('Error fetching data:', error);
    }
}

function renderTable(senderStats) {
    const tbody = document.querySelector('#statsTable tbody');
    tbody.innerHTML = '';

    senderStats.forEach((s, index) => {
        const tr = document.createElement('tr');
        tr.style.opacity = '0';
        tr.style.animation = `fadeInUp 0.3s ease forwards ${index * 0.05}s`;

        tr.innerHTML = `
            <td>${escapeHtml(s.sender)}</td>
            <td>${s.count}</td>
        `;
        tbody.appendChild(tr);
    });
}

function render2DChart(senderStats) {
    const data = senderStats.map(s => s.count);
    const categories = senderStats.map(s => s.sender.split(' ')[0]);

    const option = {
        tooltip: {
            trigger: 'axis',
            axisPointer: {
                type: 'shadow'
            }
        },
        grid: {
            left: '3%',
            right: '4%',
            bottom: '3%',
            containLabel: true
        },
        xAxis: [
            {
                type: 'category',
                data: categories,
                axisTick: {
                    alignWithLabel: true
                },
                axisLine: {
                    lineStyle: {
                        color: '#64748b'
                    }
                }
            }
        ],
        yAxis: [
            {
                type: 'value',
                axisLine: {
                    show: false
                },
                splitLine: {
                    lineStyle: {
                        color: '#e2e8f0'
                    }
                }
            }
        ],
        series: [
            {
                name: 'Emails',
                type: 'bar',
                barWidth: '60%',
                data: data,
                itemStyle: {
                    color: '#3b82f6',
                    borderRadius: [4, 4, 0, 0]
                }
            }
        ]
    };

    myChart.setOption(option);
}

function renderEmailList(emails) {
    emailList.innerHTML = '';
    emails.forEach((email, index) => {
        const div = document.createElement('div');
        div.className = 'email-item';
        // Staggered animation delay
        div.style.opacity = '0';
        div.style.animation = `fadeInUp 0.3s ease forwards ${index * 0.05}s`;

        div.innerHTML = `
            <div class="email-header">
                <span>${escapeHtml(email.sender)}</span>
                <span>${escapeHtml(email.date)}</span>
            </div>
            <div class="email-subject">${escapeHtml(email.subject)}</div>
        `;
        emailList.appendChild(div);
    });
}

function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

syncBtn.addEventListener('click', async () => {
    const originalText = syncBtn.textContent;
    syncBtn.disabled = true;
    syncBtn.textContent = 'Syncing...';

    try {
        const res = await fetch('/api/sync');
        const data = await res.json();
        await fetchData();
    } catch (error) {
        console.error(error);
        alert('Sync failed check console');
    } finally {
        syncBtn.disabled = false;
        syncBtn.textContent = originalText;
    }
});

// Start
initChart();
fetchData();
