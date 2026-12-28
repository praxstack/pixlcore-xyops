// Server History

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.ServerHist = class ServerHist extends Page.ServerUtils {
	
	onInit() {
		// called once at page load
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		
		if (!args) args = {};
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_hist'](args);
		
		return true;
	}
	
	gosub_hist(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		
		if (!args) args = {};
		this.args = args;
		
		app.showSidebar(true);
		app.highlightTab( 'Servers' );
		app.setHeaderTitle( '...' );
		
		this.loading();
		app.api.get( 'app/get_server', { id: args.id }, this.receive_snapshot.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_snapshot(resp) {
		// render snapshot details
		var args = this.args;
		var { server, data, online } = resp;
		var html = '';
		
		// make sure page is still active (API may be slow)
		if (!this.active) return;
		
		// validate args
		if (!args.mode || !args.year) return this.doFullPageError(config.ui.errors.missing_required_arguments);
		
		this.server = server;
		this.snapshot = data;
		this.online = online;
		this.charts = {};
		this.jobHistArgs = {};
		
		var sys = this.sys = find_object( config.systems, { id: args.mode } );
		if (!sys) return this.doFullPageError(substitute(config.ui.errors.unknown_history_system, { mode: encode_entities(String(args.mode)) }));
		
		var snapshot = this.snapshot;
		var server_icon = server.icon || (online ? 'router-network' : 'close-network-outline');
		var server_title = server.title || server.hostname;
		
		this.histPrep();
		
		var titles = config.ui.titles;
		var labels = config.ui.labels;
		var summary = labels.server_summary;
		var range_buttons = config.ui.buttons.historical_range;
		var mode_title = find_object(config.ui.dom.fe_esh_mode.options, { id: args.mode }).title;
		var range = this.histTitle;
		
		app.setHeaderNav([
			'server_list',
			{ icon: server_icon, loc: '#Servers?sub=view&id=' + server.id, title: encode_entities(server_title) },
			{ icon: this.histIcon, title: titles.historical_view_modes[args.mode] }
		]);
		
		app.setWindowTitle( substitute(titles.historical_server_view, { title: server_title }) );
		
		html += '<div class="box" style="border:none;">';
			html += '<div class="box_title">';
				html += '<div class="box_title_left" style="color:var(--green)">' + substitute(titles.historical_range, { title: mode_title, range }) + '</div>';
				html += `<div class="box_title_left"><div class="button secondary mobile_collapse" onClick="$P().chooseHistoricalView()"><i class="mdi mdi-calendar-cursor">&nbsp;</i><span>${range_buttons.select}</span></div></div>`;
				html += `<div class="box_title_right"><div class="button mobile_collapse tablet_hide" onClick="$P().histNavNext()"><span>${range_buttons.next[this.histUnit]}&nbsp;</span><i class="mdi mdi-chevron-right"></i></div></div>`;
				html += `<div class="box_title_right"><div class="button mobile_collapse tablet_hide" onClick="$P().histNavPrev()"><i class="mdi mdi-chevron-left">&nbsp;</i><span>${range_buttons.prev[this.histUnit]}</span></div></div>`;
			html += '</div>';
		html += '</div>';
		
		html += '<div class="box">';
			html += '<div class="box_title">';
				html += titles.server_summary;
				
				html += '<div class="clear"></div>';
			html += '</div>'; // title
			
			html += '<div class="box_content table">';
				html += '<div class="summary_grid">';
				
					// row 1
					html += '<div>';
						html += `<div class="info_label">${summary.server_id}</div>`;
						html += '<div class="info_value monospace">' + this.getNiceCopyableID(server.id) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.hostname}</div>`;
						html += '<div class="info_value">' + encode_entities(server.hostname) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.ip}</div>`;
						html += '<div class="info_value">' + this.getNiceIP(server.ip) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.label}</div>`;
						html += '<div class="info_value" id="d_vs_stat_label">' + (server.title ? encode_entities(server.title) : labels.not_available) + '</div>';
					html += '</div>';
					
					// row 2
					html += '<div>';
						html += `<div class="info_label">${labels.groups}</div>`;
						html += '<div class="info_value">' + this.getNiceGroupList(server.groups) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.architecture}</div>`;
						html += '<div class="info_value">' + this.getNiceArch(snapshot.data.arch) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.operating_system}</div>`;
						html += '<div class="info_value">' + this.getNiceOS(snapshot.data.os) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.uptime}</div>`;
						html += '<div class="info_value" id="d_vs_stat_uptime">' + this.getNiceUptime(snapshot.data.uptime_sec) + '</div>';
					html += '</div>';
					
					// row 3
					html += '<div>';
						html += `<div class="info_label">${summary.total_ram}</div>`;
						html += '<div class="info_value">' + this.getNiceMemory(snapshot.data.memory.total || 0) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.cpu_cores}</div>`;
						html += '<div class="info_value">' + substitute(summary.cpu_core_counts, {
							physical: snapshot.data.cpu.physicalCores ?? labels.not_available,
							virtual: snapshot.data.cpu.cores ?? labels.not_available
						}) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.cpu_type}</div>`;
						html += '<div class="info_value">' + this.getNiceCPUType(snapshot.data.cpu) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.virtualization}</div>`;
						html += '<div class="info_value">' + this.getNiceVirtualization(server.info.virt) + '</div>';
					html += '</div>';
					
				html += '</div>'; // summary grid
			html += '</div>'; // box content
		html += '</div>'; // box
		
		// monitors
		html += '<div class="box charts" id="d_vs_monitors">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" onInput="$P().applyMonitorFilter(this)"></div>`;
				html += this.getChartSizeSelector();
				html += substitute(titles.historical_range, { title: titles.server_monitors, range });
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// alerts
		html += '<div class="box" id="d_vs_alerts" style="">';
			html += '<div class="box_title">';
				html += substitute(titles.historical_range, { title: titles.server_alerts, range });
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// jobs
		html += '<div class="box" id="d_vs_jobs" style="">';
			html += '<div class="box_title">';
				
				html += '<div class="box_title_widget" style="overflow:visible; min-width:120px; max-width:200px; font-size:13px;">' + this.getFormMenuSingle({
					id: 'fe_vs_job_filter',
					options: this.buildJobFilterOpts(),
					value: this.jobHistArgs.filter || '',
					onChange: '$P().applyJobHistoryFilters()',
					'data-shrinkwrap': 1
				}) + '</div>';
				
				html += substitute(titles.historical_range, { title: titles.server_jobs, range });
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		this.div.html(html).buttonize();
		
		this.setupMonitors();
		this.fetchAlertHistory();
		this.fetchJobHistory();
		
		SingleSelect.init( this.div.find('#fe_vs_job_filter, .sel_chart_size') );
	}
	
	setupMonitors() {
		// setup custom monitors (updated every minute)
		var self = this;
		var server = this.server;
		var monitors = this.monitors = [];
		var html = '';
		var chart_size = app.getPref('chart_size') || 'medium';
		html += '<div class="chart_grid_horiz ' + chart_size + '">';
		
		app.monitors.forEach( function(mon_def) {
			if (!mon_def.display) return;
			if (mon_def.groups.length && !app.includesAny(mon_def.groups, server.groups)) return;
			monitors.push(mon_def);
			
			html += '<div><canvas id="c_vs_' + mon_def.id + '" class="chart"></canvas></div>';
		} );
		
		html += '</div>';
		this.div.find('#d_vs_monitors > div.box_content').html( html );
		
		if (!monitors.length) {
			// odd situation, no monitors match this server
			this.div.find('#d_vs_monitors').hide();
			return;
		}
		
		monitors.forEach( function(def, idx) {
			var chart = self.createChart({
				"canvas": '#c_vs_' + def.id,
				"title": def.title,
				"dataType": def.data_type,
				"dataSuffix": def.suffix,
				"showDataGaps": true,
				"delta": def.delta || false,
				"deltaMinValue": def.delta_min_value ?? false,
				"divideByDelta": def.divide_by_delta || false,
				"minVertScale": def.min_vert_scale || 0,
				"legend": false, // single layer, no legend needed
				"zoom": {
					xMin: self.epochStart,
					xMax: self.epochEnd
				},
				"_allow_zoom": true
			});
			self.charts[ def.id ] = chart;
			self.setupChartHover(def.id);
		});
		
		// request data from server
		var opts = {
			server: server.id,
			sys: this.sys.id,
			date: this.epochStart,
			limit: this.chartLimit
		};
		
		app.api.get( 'app/get_historical_monitor_data', opts, function(resp) {
			if (!self.active) return; // sanity
			
			if (!resp.rows.length) {
				for (var key in self.charts) {
					self.charts[key].destroy();
				}
				self.charts = {};
				self.div.find('#d_vs_monitors > div.box_content').html( `<div class="inline_page_message">${config.ui.messages.no_data_in_range}</div>` );
				return;
			}
			
			// now iterate over all our monitors
			monitors.forEach( function(def, idx) {
				var chart = self.charts[def.id];
				
				chart.addLayer({
					id: server.id,
					title: self.getNiceServerText(server),
					data: self.getMonitorChartData(resp.rows, def),
					color: app.colors[ idx % app.colors.length ]
				});
			}); // foreach mon
			
			// self.div.find('#d_vs_monitors div.chart_grid_horiz').removeClass('loading');
		}); // api.get
		
		// prepopulate filter if saved
		if (this.monitorFilter) {
			var $elem = this.div.find('#d_vs_monitors .box_title_widget input[type="text"]');
			$elem.val( this.monitorFilter );
			this.applyMonitorFilter( $elem.get(0) );
		}
	}
	
	onDeactivate() {
		// called when page is deactivated
		delete this.servers;
		delete this.monitors;
		delete this.server;
		delete this.snapshot;
		delete this.online;
		delete this.epochStart;
		delete this.epochEnd;
		delete this.chartLimit;
		delete this.jobHistArgs;
		delete this.chartZoom;
		delete this.histTitle;
		delete this.histIcon;
		delete this.histUnit;
		
		// destroy charts if applicable (view page)
		if (this.charts) {
			for (var key in this.charts) {
				this.charts[key].destroy();
			}
			delete this.charts;
		}
		
		this.div.html( '' );
		return true;
	}
	
};
