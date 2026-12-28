// Snapshot Page

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Snapshots = class Snapshots extends Page.ServerUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		
		// debounce for group snaps
		this.applyServerTableFiltersDebounce = debounce( this.applyServerTableFilters.bind(this), 250 );
		this.renderContainerTableDebounce = debounce( this.renderGroupContainerTable.bind(this), 1000 );
		this.renderProcessTableDebounce = debounce( this.renderGroupProcessTable.bind(this), 1000 );
		this.renderConnectionTableDebounce = debounce( this.renderGroupConnectionTable.bind(this), 1000 );
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		
		if (!args) args = {};
		if (!args.sub && args.id) args.sub = 'view';
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// snapshot history / search
		var self = this;
		var args = this.args;
		
		if (!args.offset) args.offset = 0;
		if (!args.limit) args.limit = config.items_per_page;
		
		app.setWindowTitle('snapshot_history');
		app.setHeaderTitle('snapshot_history');
		
		var html = '';
		html += '<div class="box" style="border:none;">';
		html += '<div class="box_content" style="padding:20px;">';
			
			// options
			html += '<div id="d_s_adv" class="form_grid" style="margin-bottom:25px">';
				
				// source
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_ss_source',
						content: this.getFormMenuSingle({
							id: 'fe_ss_source',
							options: [['', config.ui.menu_bits.any_snapshot_source]].concat( config.ui.menus.snapshot_source_menu ),
							value: args.source || '',
							default_icon: 'palette-swatch-outline',
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// server
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_ss_server',
						content: this.getFormMenuSingle({
							id: 'fe_ss_server',
							options: [['', config.ui.menu_bits.any_server]].concat( sort_by(Object.values(app.servers), 'hostname').map( function(server) {
								return merge_objects( { title: server.hostname }, server );
							} ) ),
							value: args.server || '',
							default_icon: 'router-network',
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// group
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_ss_group',
						content: this.getFormMenuSingle({
							id: 'fe_ss_group',
							options: [['', config.ui.menu_bits.any_group]].concat( app.groups ),
							value: args.group || '',
							default_icon: 'server-network',
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// date
				html += '<div class="form_cell">';
					var date_items = config.ui.menus.date_range_menu_items;
					html += this.getFormRow({
						id: 'd_ss_date',
						content: this.getFormMenuSingle({
							id: 'fe_ss_date',
							options: date_items.map( function(item) { 
								return item[0] ? { id: item[0], title: item[1], icon: 'calendar-range' } : item; 
							} ),
							value: args.date,
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// sort
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_ss_sort',
						content: this.getFormMenuSingle({
							id: 'fe_ss_sort',
							value: args.sort,
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
			html += '</div>'; // form_grid
		
		// buttons at bottom
		html += '<div class="box_buttons" style="padding:0">';
			html += `<div class="button primary" onClick="$P().navSearch()"><i class="mdi mdi-magnify">&nbsp;</i>${config.ui.buttons.search}</div>`;
			// html += '<div class="clear"></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box_content
		html += '</div>'; // box
		
		html += '<div id="d_search_results"><div class="loading_container"><div class="loading"></div></div></div>';
		
		this.div.html( html ).buttonize();
		this.addPageDescription();
		
		var sargs = this.getSearchArgs();
		
		SingleSelect.init( this.div.find('#fe_ss_source, #fe_ss_server, #fe_ss_group, #fe_ss_date, #fe_ss_sort') );
		// $('.header_search_widget').hide();
		
		this.div.find('#fe_ss_source, #fe_ss_server, #fe_ss_group, #fe_ss_date, #fe_ss_sort').on('change', function() {
			self.navSearch();
		});
		
		this.doSearch();
		
		return true;
	}
	
	getSearchArgs() {
		// get form values, return search args object
		var args = {};
		
		var source = this.div.find('#fe_ss_source').val();
		if (source) args.source = source;
		
		var server = this.div.find('#fe_ss_server').val();
		if (server) args.server = server;
		
		var group = this.div.find('#fe_ss_group').val();
		if (group) args.group = group;
		
		var date = this.div.find('#fe_ss_date').val();
		if (date) args.date = date;
		
		var sort = this.div.find('#fe_ss_sort').val();
		if (sort != 'date_desc') args.sort = sort;
		
		if (!num_keys(args)) return null;
		
		return args;
	}
	
	navSearch() {
		// convert form into query and redirect
		app.clearError();
		
		var args = this.getSearchArgs();
		if (!args) {
			Nav.go( this.selfNav({}) );
			return;
		}
		
		Nav.go( this.selfNav(args) );
	}
	
	getSearchQuery(args) {
		// construct actual unbase simple query syntax
		var query = '';
		
		if (args.source) query += ' source:' + args.source;
		if (args.server) query += ' server:' + args.server;
		if (args.group) query += ' groups:' + args.group;
		
		if (args.date) {
			query += ' ' + this.getDateRangeQuery('date', args.date);
		}
		
		return query.trim();
	}
	
	doSearch() {
		// actually perform the search
		var args = this.args;
		var query = this.getSearchQuery(args);
		
		// compose search query
		var sopts = {
			query: query.trim(),
			offset: args.offset || 0,
			limit: args.limit || config.items_per_page,
			compact: 1
		};
		switch (args.sort) {
			case 'date_asc':
				sopts.sort_by = '_id'; 
				sopts.sort_dir = 1;
			break;
			
			case 'date_desc':
				sopts.sort_by = '_id'; 
				sopts.sort_dir = -1;
			break;
		} // sort
		
		app.api.get( 'app/search_snapshots', sopts, this.receiveResults.bind(this) );
	}
	
	receiveResults(resp) {
		// receive search results
		var self = this;
		var $results = this.div.find('#d_search_results');
		var html = '';
		
		if (!this.active) return; // sanity
		
		this.lastSearchResp = resp;
		this.snapshots = [];
		if (resp.rows) this.snapshots = resp.rows;
		
		var grid_args = {
			id: 't_snapshot_history',
			resp: resp,
			class: 'data_grid snapshot_grid',
			offset: this.args.offset || 0,
			limit: this.args.limit,
			pagination_link: '$P().searchPaginate',
			primary: true
		};
		
		html += '<div class="box">';
		
		html += '<div class="box_title" style="' + (this.snapshots.length ? 'padding-bottom:10px' : '') + '">';
			html += this.getSearchArgs() ? config.ui.titles.search_results : config.ui.titles.all_snapshots;
			html += '<div class="clear"></div>';
		html += '</div>';
		
		html += '<div class="box_content table">';
		
		html += this.getPaginatedGrid( grid_args, function(item, idx) {
			var na = config.ui.labels.not_available;
			var nice_target = '', nice_uptime = na, nice_avg = na, nice_mem = na;
			
			if (item.type == 'group') {
				nice_target = self.getNiceGroup( item.groups[0], true );
			}
			else {
				if (!item.data) item.data = {}; // sanity
				if (!item.data.memory) item.data.memory = {}; // sanity
				if (!item.data.load) item.data.load = [0]; // sanity
				nice_target = self.getNiceServer(item.server, true);
				nice_uptime = get_text_from_seconds(item.data.uptime_sec || 0, true, true);
				nice_avg = item.data.load.map( function(avg) { return short_float(avg); } ).join(', ');
				nice_mem = get_text_from_bytes(item.data.memory.available || 0);
			}
			
			return [
				'<b>' + self.getNiceSnapshotID(item, true) + '</b>',
				self.getNiceSnapshotSource(item),
				nice_target,
				nice_uptime,
				nice_avg,
				nice_mem,
				self.getRelativeDateTime(item.date)
			];
		} );
		
		if (this.snapshots.length && (app.hasPrivilege('admin') || !app.isUserLimited())) {
			html += '<div style="margin-top: 30px;">';
			if (app.hasPrivilege('admin')) html += `<div class="button right danger" style="margin-left:15px;" onClick="$P().do_bulk_delete()"><i class="mdi mdi-trash-can-outline">&nbsp;</i>${config.ui.buttons.delete_all}</div>`;
			if (!app.isUserLimited()) html += `<div class="button right secondary" onClick="$P().do_bulk_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i>${config.ui.buttons.export_all}</div>`;
			html += '<div class="clear"></div>';
			html += '</div>';
		}
		
		html += '</div>'; // box_content
		html += '</div>'; // box
		
		$results.html( html );
	}
	
	do_bulk_export() {
		// prompt for options, then start bulk download
		var args = this.args;
		var query = this.getSearchQuery(args);
		var sopts = { index: 'snapshots', query };
		
		switch (args.sort) {
			case 'date_asc':
				sopts.sort_by = '_id'; 
				sopts.sort_dir = 1;
			break;
			
			case 'date_desc':
				sopts.sort_by = '_id'; 
				sopts.sort_dir = -1;
			break;
		} // sort
		
		this.show_bulk_search_export_dialog('bulk_export_snapshots', sopts);
	}
	
	do_bulk_delete() {
		// start bulk delete job after danger confirmation
		var total = this.lastSearchResp.list.length;
		var args = this.args;
		var query = this.getSearchQuery(args);
		
		var message = substitute(config.ui.messages.bulk_delete_confirm, { count: commify(total) });
		Dialog.confirmDanger( 'delete_all_snapshots', message, ['trash-can', config.ui.buttons.delete_all_confirm], function(result) {
			if (!result) return;
			app.clearError();
			Dialog.showProgress( 1.0, 'start_bulk_delete' );
			
			app.api.post( 'app/bulk_search_delete', { index: 'snapshots', query: query || '*' }, function(resp) {
				Dialog.hideProgress();
				app.showMessage('success', 'bulk_delete_started', 8, '#Dashboard');
			} ); // api.post
		} ); // confirm
	}
	
	searchPaginate(offset) {
		// special hook for intercepting pagination clicks
		this.args.offset = offset;
		
		var url = '#' + this.ID + (num_keys(this.args) ? compose_query_string(this.args) : '');
		history.pushState( null, '', url );
		Nav.loc = url.replace(/^\#/, '');
		
		this.div.find('#d_search_results .box_content').addClass('loading');
		this.doSearch();
	}
	
	gosub_view(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		
		if (!args) args = {};
		this.args = args;
		
		app.showSidebar(true);
		app.setHeaderTitle( '...' );
		
		this.snapshot = null;
		this.charts = {};
		
		this.loading();
		app.api.get( 'app/search_snapshots', { query: '#id:' + args.id, verbose: 1 }, this.receive_snapshot.bind(this), this.fullPageError.bind(this) );
		return true;
	}
	
	receive_snapshot(resp) {
		// render snapshot details
		var self = this;
		var html = '';
		
		// make sure page is still active (API may be slow)
		if (!this.active) return;
		
		var snapshot = this.snapshot = resp.rows[0];
		if (!snapshot) return this.doFullPageError(substitute(config.ui.errors.snapshot_not_found, { id: encode_entities(String(this.args.id)) }));
		
		if (snapshot.type == 'group') return this.receive_group_snapshot(resp);
		
		var titles = config.ui.titles;
		var labels = config.ui.labels;
		var summary = labels.server_summary;
		
		app.setHeaderNav([
			'snapshot_list',
			'snapshot_details'
		]);
		
		app.setWindowTitle( substitute(titles.viewing_snapshot, { id: snapshot.id }) );
		
		html += '<div class="box">';
			html += '<div class="box_title">';
				html += titles.snapshot_summary;
				if (app.hasPrivilege('delete_snapshots')) {
					html += `<div class="button right danger phone_collapse" onClick="$P().showDeleteSnapshotDialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>${config.ui.buttons.delete}</span></div>`;
				}
				html += '<div class="clear"></div>';
			html += '</div>'; // title
			
			html += '<div class="box_content table">';
				html += '<div class="summary_grid">';
				
					// row 1
					html += '<div>';
						html += `<div class="info_label">${labels.snapshot_summary.id}</div>`;
						html += '<div class="info_value monospace">' + this.getNiceCopyableID(snapshot.id) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.server}</div>`;
						html += '<div class="info_value">' + this.getNiceServer(snapshot.server, true) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.snapshot_summary.source}</div>`;
						html += '<div class="info_value">' + this.getNiceSnapshotSource(snapshot) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.date_time}</div>`;
						html += '<div class="info_value">' + this.getRelativeDateTime(snapshot.date) + '</div>';
					html += '</div>';
					
					// row 2
					html += '<div>';
						html += `<div class="info_label">${labels.groups}</div>`;
						html += '<div class="info_value">' + this.getNiceGroupList(snapshot.groups) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.snapshot_summary.ip_address}</div>`;
						html += '<div class="info_value">' + this.getNiceIP(snapshot.ip) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.architecture}</div>`;
						html += '<div class="info_value">' + this.getNiceArch(snapshot.data.arch) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${summary.operating_system}</div>`;
						html += '<div class="info_value">' + this.getNiceOS(snapshot.data.os) + '</div>';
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
						html += `<div class="info_label">${summary.uptime}</div>`;
						html += '<div class="info_value">' + this.getNiceUptime(snapshot.data.uptime_sec) + '</div>';
					html += '</div>';
					
				html += '</div>'; // summary grid
			html += '</div>'; // box content
		html += '</div>'; // box
		
		// alerts
		html += '<div class="box" id="d_vs_alerts" style="display:none">';
			html += '<div class="box_title">';
				html += titles.snapshot_alerts;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// jobs
		html += '<div class="box" id="d_vs_jobs" style="display:none">';
			html += '<div class="box_title">';
				html += titles.snapshot_jobs;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// quickmon charts
		html += '<div class="box charts" id="d_vs_quickmon" style="display:none">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" onInput="$P().applyQuickMonitorFilter(this)"></div>`;
				html += this.getChartSizeSelector('chart_size_quick');
				html += titles.quick_look_snapshot_minute;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// mem details
		html += '<div class="box" id="d_vs_mem">';
			html += '<div class="box_title">';
				html += titles.server_memory_details;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getMemDetails(snapshot);
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// cpu details
		html += '<div class="box" id="d_vs_cpus">';
			html += '<div class="box_title">';
				html += titles.server_cpu_details;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getCPUDetails(snapshot);
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// monitor dash grid
		html += '<div class="dash_grid">';
			html += this.getMonitorGrid(snapshot);
		html += '</div>';
		
		// monitors
		html += '<div class="box charts" id="d_vs_monitors">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" onInput="$P().applyMonitorFilter(this)"></div>`;
				html += this.getChartSizeSelector();
				html += titles.server_monitors_snapshot_hour;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// containers
		if (snapshot.data && snapshot.data.docker) {
			html += '<div class="box" id="d_vs_conts">';
				html += '<div class="box_title">';
					html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" data-id="t_snap_conts" onInput="$P().applyTableFilter(this)"></div>`;
					html += titles.snapshot_containers;
				html += '</div>';
				html += '<div class="box_content table">';
					html += this.getContainerTable(snapshot);
				html += '</div>'; // box_content
			html += '</div>'; // box
		}
		
		// processes
		html += '<div class="box" id="d_vs_procs">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" data-id="t_snap_procs" onInput="$P().applyTableFilter(this)"></div>`;
				html += titles.snapshot_processes;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getProcessTable(snapshot);
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// connections
		html += '<div class="box" id="d_vs_conns">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" data-id="t_snap_conns" onInput="$P().applyTableFilter(this)"></div>`;
				html += titles.server_network_connections;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getConnectionTable(snapshot);
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// network interfaces
		html += '<div class="box" id="d_vs_ifaces">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" data-id="t_snap_ifaces" onInput="$P().applyTableFilter(this)"></div>`;
				html += titles.server_network_interfaces;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getInterfaceTable(snapshot);
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// mounts
		html += '<div class="box" id="d_vs_fs">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" data-id="t_snap_fs" onInput="$P().applyTableFilter(this)"></div>`;
				html += titles.server_filesystems;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getMountTable(snapshot);
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		this.div.html(html).buttonize();
		
		SingleSelect.init( this.div.find('select.sel_chart_size') );
		
		this.getSnapshotAlerts();
		this.getSnapshotJobs();
		this.setupQuickMonitors();
		this.setupMonitors();
	}
	
	getSnapshotAlerts() {
		// fetch alerts associated with snapshot
		var self = this;
		var snapshot = this.snapshot;
		
		if (!snapshot.alerts || !snapshot.alerts.length) {
			this.alerts = [];
			return this.renderSnapshotAlerts();
		}
		
		app.api.get( 'app/get_alert_invocations', { ids: snapshot.alerts }, function(resp) {
			self.alerts = resp.alerts || [];
			self.renderSnapshotAlerts();
		});
	}
	
	getSnapshotJobs() {
		// fetch info about all snapshot jobs
		var self = this;
		var snapshot = this.snapshot;
		
		if (!snapshot.jobs || !snapshot.jobs.length) {
			this.jobs = [];
			return this.renderSnapshotJobs();
		}
		
		app.api.get( 'app/get_jobs', { ids: snapshot.jobs }, function(resp) {
			self.jobs = resp.jobs || [];
			self.renderSnapshotJobs();
		});
	}
	
	setupQuickMonitors() {
		// render empty quickmon charts, then request full data
		var self = this;
		var snapshot = this.snapshot;
		var server = app.servers[ snapshot.server ] || null;
		
		if (server && !server.info.quickmon) return;
		if (!snapshot.quickmon || !snapshot.quickmon.length) return;
		
		var html = '';
		html += '<div class="chart_grid_horiz ' + (app.getPref('chart_size_quick') || 'medium') + '">';
		
		config.quick_monitors.forEach( function(def) {
			// { "id": "cpu_load", "title": "CPU Load Average", "source": "cpu.avgLoad", "type": "float", "suffix": "" },
			var attribs = '';
			if (def.groups && def.groups.length && !app.includesAny(snapshot.groups, def.groups)) attribs = ' style="display:none"';
			html += '<div' + attribs + '><canvas id="c_vs_' + def.id + '" class="chart"></canvas></div>';
		} );
		
		html += '</div>';
		this.div.find('#d_vs_quickmon').show();
		this.div.find('#d_vs_quickmon > div.box_content').html( html );
		
		config.quick_monitors.forEach( function(def, idx) {
			var chart = self.createChart({
				"canvas": '#c_vs_' + def.id,
				"title": def.title,
				"dataType": def.type,
				"dataSuffix": def.suffix,
				"minVertScale": def.min_vert_scale || 0,
				"delta": def.delta || false,
				"deltaMinValue": def.delta_min_value ?? false,
				"divideByDelta": def.divide_by_delta || false,
				"legend": false, // single layer, no legend needed
				"_quick": true
			});
			self.charts[ def.id ] = chart;
			self.setupChartHover(def.id);
			
			chart.addLayer({
				id: snapshot.server,
				title: server ? self.getNiceServerText(server) : snapshot.server,
				data: self.getQuickMonChartData(snapshot.quickmon || [], def.id),
				color: app.colors[ idx % app.colors.length ]
			});
		});
		
		// prepopulate filter if saved
		if (this.quickMonitorFilter) {
			var $elem = this.div.find('#d_vs_quickmon .box_title_widget input[type="text"]');
			$elem.val( this.quickMonitorFilter );
			this.applyQuickMonitorFilter( $elem.get(0) );
		}
	}
	
	setupMonitors() {
		// setup custom monitors
		var self = this;
		var snapshot = this.snapshot;
		var server = app.servers[ snapshot.server ] || { id: snapshot.server, hostname: snapshot.server };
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
		
		// center charts around snapshot timestamp (normalized to minute)
		var epoch_minute = snapshot.date - (snapshot.date % 60);
		this.epochStart = epoch_minute - 1800;
		this.epochEnd = epoch_minute + 1800;
		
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
				// "zoom": {
				// 	xMin: self.epochStart,
				// 	xMax: self.epochEnd
				// },
				"_allow_zoom": true
			});
			self.charts[ def.id ] = chart;
			self.setupChartHover(def.id);
		});
		
		// request data from server
		var opts = {
			server: server.id,
			sys: 'hourly',
			date: this.epochStart,
			limit: 60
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
				
				var rows = chart.layers[0].data;
				for (var idx = 0, len = rows.length; idx < len; idx++) {
					var row = rows[idx];
					if (!row.label && (row.x == epoch_minute)) {
						row.label = { "text": config.ui.labels.snapshot_chart_marker, "color": "gray", "tooltip": false };
						idx = len;
					}
				}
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
	
	receive_group_snapshot(resp) {
		// render snapshot details
		var self = this;
		var html = '';
		
		// make sure page is still active (API may be slow)
		if (!this.active) return;
		
		var snapshot = this.snapshot = resp.rows[0];
		if (!snapshot) return this.doFullPageError(substitute(config.ui.errors.snapshot_not_found, { id: encode_entities(String(this.args.id)) }));
		
		// format data for group view
		var group = this.group = snapshot.group_def;
		var servers = snapshot.servers;
		
		servers.forEach( function(server, idx) {
			server.snapshot = snapshot.snapshots[idx];
			server.quick = server.snapshot; // for mem/cpu donuts
			server.quick.data.mem = server.quick.data.memory;
			server.quickmon = snapshot.quickmons[idx]; // for quckmon graphs
		} );
		
		// sort servers by label/hostname ascending
		servers.sort( function(a, b) {
			return (a.title || a.hostname).toLowerCase().localeCompare( (b.title || b.hostname).toLowerCase() );
		} );
		
		// assign colors
		servers.forEach( function(server, idx) {
			server.color = app.colors[ idx % app.colors.length ];
		} );
		
		this.servers = servers;
		this.epoch = snapshot.date;
		
		// give hint for behavior in components (like the server table)
		this.groupMode = 'snapshot';
		
		var titles = config.ui.titles;
		var labels = config.ui.labels;
		
		app.setHeaderNav([
			'snapshot_list',
			'group_snapshot_details'
		]);
		
		app.setWindowTitle( substitute(titles.viewing_group_snapshot, { id: snapshot.id }) );
		
		var nice_match = '';
		if (group.hostname_match == '(?!)') nice_match = labels.no_hostname_match;
		else nice_match = '<span class="regexp">/' + group.hostname_match + '/</span>';
		
		html += '<div class="box">';
			html += '<div class="box_title">';
				html += titles.group_snapshot_summary;
				
				if (app.hasPrivilege('delete_snapshots')) {
					html += `<div class="button right danger" onClick="$P().showDeleteSnapshotDialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i>${config.ui.buttons.delete}</div>`;
				}
				// html += '<div class="button secondary right" onClick="$P().do_edit_from_view()"><i class="mdi mdi-file-edit-outline">&nbsp;</i>Edit Event...</div>';
				// html += '<div class="button right" onClick="$P().do_run_from_view()"><i class="mdi mdi-run-fast">&nbsp;</i>Run Now</div>';
				html += '<div class="clear"></div>';
			html += '</div>'; // title
			
			html += '<div class="box_content table">';
				html += '<div class="summary_grid">';
				
					// row 1
					html += '<div>';
						html += `<div class="info_label">${labels.snapshot_summary.id}</div>`;
						html += '<div class="info_value">' + this.getNiceCopyableID(snapshot.id) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.snapshot_summary.group}</div>`;
						html += '<div class="info_value">' + this.getNiceGroup(this.group) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.snapshot_summary.source}</div>`;
						html += '<div class="info_value">' + this.getNiceSnapshotSource(snapshot) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.date_time}</div>`;
						html += '<div class="info_value">' + this.getRelativeDateTime(snapshot.date) + '</div>';
					html += '</div>';
					
					// row 2
					html += '<div>';
						html += `<div class="info_label">${labels.hostname_match}</div>`;
						html += '<div class="info_value regexp">' + nice_match + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.servers}</div>`;
						html += '<div class="info_value" id="d_vg_stat_servers">' + commify(this.servers.length) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.alert_actions}</div>`;
						html += '<div class="info_value">' + commify(group.alert_actions.length) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.author}</div>`;
						html += '<div class="info_value">' + this.getNiceUser(group.username) + '</div>';
					html += '</div>';
					
					// row 3
					html += '<div>';
						html += `<div class="info_label">${labels.architectures}</div>`;
						html += '<div class="info_value" id="d_vg_stat_arches">' + this.getNiceArches(this.servers) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.operating_systems}</div>`;
						html += '<div class="info_value" id="d_vg_stat_oses">' + this.getNiceOSes(this.servers) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.cpu_types}</div>`;
						html += '<div class="info_value" id="d_vg_stat_cputypes">' + this.getNiceCPUTypes(this.servers) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${labels.virtualization}</div>`;
						html += '<div class="info_value" id="d_vg_stat_virts">' + this.getNiceVirts(this.servers) + '</div>';
					html += '</div>';
					
				html += '</div>'; // summary grid
			html += '</div>'; // box content
		html += '</div>'; // box
		
		// server table
		html += '<div id="d_vg_servers"></div>';
		
		// alerts
		html += '<div class="box" id="d_vs_alerts" style="display:none">';
			html += '<div class="box_title">';
				html += `${titles.snapshot_alerts} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// jobs
		html += '<div class="box" id="d_vs_jobs" style="display:none">';
			html += '<div class="box_title">';
				html += `${titles.snapshot_jobs} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// quickmon charts
		html += '<div class="box charts" id="d_vg_quickmon" style="display:none">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" onInput="$P().applyQuickMonitorFilter(this)"></div>`;
				html += this.getChartSizeSelector('chart_size_quick');
				html += `${titles.quick_look_snapshot_minute} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// mem details
		html += '<div class="box" id="d_vg_mem">';
			html += '<div class="box_title">';
				html += this.getCPUMemMergeSelector('mem');
				html += `${titles.group_memory_details} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getGroupMemDetails();
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// cpu details
		html += '<div class="box" id="d_vg_cpus">';
			html += '<div class="box_title">';
				html += this.getCPUMemMergeSelector('cpu');
				html += `${titles.group_cpu_details} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getGroupCPUDetails();
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// monitors
		html += '<div class="box charts" id="d_vg_monitors">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" onInput="$P().applyMonitorFilter(this)"></div>`;
				html += this.getChartSizeSelector();
				html += `${titles.group_monitors_snapshot_hour} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// containers
		html += '<div class="box" id="d_vg_conts" style="display:none">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" data-id="t_grp_conts" onInput="$P().applyTableFilter(this)"></div>`;
				html += `${titles.group_snapshot_containers} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// processes
		html += '<div class="box" id="d_vg_procs">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" data-id="t_snap_procs" onInput="$P().applyTableFilter(this)"></div>`;
				html += `${titles.group_snapshot_processes} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// connections
		html += '<div class="box" id="d_vg_conns">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(labels.filter)}" value="" data-id="t_snap_conns" onInput="$P().applyTableFilter(this)"></div>`;
				html += `${titles.group_snapshot_connections} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		this.div.html(html).buttonize();
		
		SingleSelect.init( this.div.find('select.sel_chart_size, select.sel_cpu_mem_merge') );
		
		this.updateGroupServerTable(); // this populates visibleServerIDs, mind
		
		this.getGroupSnapshotAlerts();
		this.getGroupSnapshotJobs();
		
		this.setupGroupQuickMonitors();
		this.setupGroupMonitors();
		
		// this.updateDonutDashUnits();
	}
	
	getGroupSnapshotAlerts() {
		// fetch alerts associated with snapshot
		var self = this;
		var snapshot = this.snapshot;
		
		if (!snapshot.alerts || !snapshot.alerts.length) {
			this.alerts = [];
			return this.renderSnapshotAlerts();
		}
		
		app.api.get( 'app/get_alert_invocations', { ids: snapshot.alerts }, function(resp) {
			self.alerts = resp.alerts || [];
			self.updateGroupServerTable(); // this ultimately calls renderSnapshotAlerts
		});
	}
	
	getGroupSnapshotJobs() {
		// fetch info about all snapshot jobs
		var self = this;
		var snapshot = this.snapshot;
		
		if (!snapshot.jobs || !snapshot.jobs.length) {
			this.jobs = [];
			return this.renderSnapshotJobs();
		}
		
		app.api.get( 'app/get_jobs', { ids: snapshot.jobs }, function(resp) {
			self.jobs = resp.jobs || [];
			self.updateGroupServerTable(); // this ultimately calls renderSnapshotJobs
		});
	}
	
	updateDonutDashUnits() {
		// called every 1s by server push
		if (this.donutDashUnits) {
			this.resetDetailAnimation();
			this.updateGroupMemDetails();
			this.updateGroupCPUDetails();
			this.startDetailAnimation();
		}
	}
	
	renderGroupFilteredSections() {
		// render all sections that are affected by visibleServerIDs
		this.renderSnapshotJobs();
		this.renderSnapshotAlerts();
		this.renderGroupContainerTable();
		this.renderGroupProcessTable();
		this.renderGroupConnectionTable();
		this.updateDonutDashUnits();
	}
	
	setupGroupQuickMonitors() {
		// render empty quickmon charts, then request full data
		var self = this;
		var group = this.group;
		var html = '';
		html += '<div class="chart_grid_horiz ' + (app.getPref('chart_size_quick') || 'medium') + '">';
		
		// see if any of our servers have quickmon data, hide if not
		var yes_quickmon = false;
		this.servers.forEach( function(server) {
			if (server.quickmon && server.quickmon.length) yes_quickmon = true;
		} );
		if (!yes_quickmon) return;
		
		config.quick_monitors.forEach( function(def) {
			// { "id": "cpu_load", "title": "CPU Load Average", "source": "cpu.avgLoad", "type": "float", "suffix": "" },
			var attribs = '';
			if (def.groups && def.groups.length && !def.groups.includes(group.id)) attribs = ' style="display:none"';
			html += '<div' + attribs + '><canvas id="c_vg_' + def.id + '" class="chart"></canvas></div>';
		} );
		
		html += '</div>';
		
		this.div.find('#d_vg_quickmon').show();
		this.div.find('#d_vg_quickmon > div.box_content').html( html );
		
		config.quick_monitors.forEach( function(def, idx) {
			var chart = self.createChart({
				"canvas": '#c_vg_' + def.id,
				"title": def.title,
				"dataType": def.type,
				"dataSuffix": def.suffix,
				"minVertScale": def.min_vert_scale || 0,
				"delta": def.delta || false,
				"deltaMinValue": def.delta_min_value ?? false,
				"divideByDelta": def.divide_by_delta || false,
				"fill": false,
				"clip": true,
				"live": true,
				"_quick": true,
				"_allow_flatten": true,
				"_idx": idx,
			});
			self.charts[ def.id ] = chart;
			self.updateChartFlatten(def.id);
			self.setupChartHover(def.id);
		});
		
		// we have all data already in this case (snapshot preload)
		this.servers.forEach( function(server) {
			var rows = server.quickmon;
			
			// now iterate over all quick monitors
			config.quick_monitors.forEach( function(def, idx) {
				var chart = self.charts[def.id];
				
				chart.addLayer({
					id: server.id,
					title: self.getNiceServerText(server),
					data: self.getQuickMonChartData(rows, def.id),
					color: server.color,
					hidden: !self.visibleServerIDs[ server.id ]
				});
			}); // foreach mon
		} ); // foreach server
		
		// prepopulate filter if saved
		if (this.quickMonitorFilter) {
			var $elem = this.div.find('#d_vg_quickmon .box_title_widget input[type="text"]');
			$elem.val( this.quickMonitorFilter );
			this.applyQuickMonitorFilter( $elem.get(0) );
		}
	}
	
	setupGroupMonitors() {
		// setup custom monitors
		var self = this;
		var group = this.group;
		var snapshot = this.snapshot;
		var monitors = this.monitors = [];
		var html = '';
		html += '<div class="chart_grid_horiz ' + (app.getPref('chart_size') || 'medium') + '">';
		
		app.monitors.forEach( function(mon_def) {
			if (!mon_def.display) return;
			if (mon_def.groups.length && !mon_def.groups.includes(group.id)) return;
			monitors.push(mon_def);
			
			html += '<div><canvas id="c_vg_' + mon_def.id + '" class="chart"></canvas></div>';
		} );
		
		html += '</div>';
		this.div.find('#d_vg_monitors > div.box_content').html( html );
		
		if (!monitors.length) {
			// odd situation, no monitors match this group
			this.div.find('#d_vg_monitors').hide();
			return;
		}
		
		monitors.forEach( function(def, idx) {
			var chart = self.createChart({
				"canvas": '#c_vg_' + def.id,
				"title": def.title,
				"dataType": def.data_type,
				"dataSuffix": def.suffix,
				"delta": def.delta || false,
				"deltaMinValue": def.delta_min_value ?? false,
				"divideByDelta": def.divide_by_delta || false,
				"minVertScale": def.min_vert_scale || 0,
				"showDataGaps": false,
				"fill": false,
				"live": true,
				"_allow_zoom": true,
				"_allow_flatten": true,
				"_idx": idx
			});
			self.charts[ def.id ] = chart;
			self.updateChartFlatten(def.id);
			self.setupChartHover(def.id);
		});
		
		// center charts around snapshot timestamp (normalized to minute)
		var epoch_minute = snapshot.date - (snapshot.date % 60);
		this.epochStart = epoch_minute - 1800;
		this.epochEnd = epoch_minute + 1800;
		
		// setup async server requests
		this.serverQueue = [ ...this.servers ];
		this.serverRequestsInFlight = 0;
		this.serverRequestsMax = config.server_requests_max || 6;
		
		for (var idx = 0; idx < this.serverRequestsMax; idx++) {
			this.manageServerRequests();
		}
		
		// prepopulate filter if saved
		if (this.monitorFilter) {
			var $elem = this.div.find('#d_vg_monitors .box_title_widget input[type="text"]');
			$elem.val( this.monitorFilter );
			this.applyMonitorFilter( $elem.get(0) );
		}
	}
	
	manageServerRequests() {
		// manage server requests for monitor data
		var self = this;
		var monitors = this.monitors;
		var handleError = function() { self.serverRequestsInFlight--; self.manageServerRequests(); };
		
		if (!this.active || !this.serverQueue || !this.serverQueue.length) return;
		if (this.serverRequestsInFlight >= this.serverRequestsMax) return;
		
		var server = this.serverQueue.shift();
		this.serverRequestsInFlight++;
		
		var snapshot = this.snapshot;
		var epoch_minute = snapshot.date - (snapshot.date % 60);
		
		var opts = {
			server: server.id,
			sys: 'hourly',
			date: this.epochStart,
			limit: 60
		};
		
		// request snapshot hour from server
		// NOTE: This must be a POST, so it bypasses the API queue
		app.api.post( 'app/get_historical_monitor_data', opts, function(resp) {
			if (!self.active) return; // sanity
			self.serverRequestsInFlight--; 
			
			// now iterate over all our monitors
			monitors.forEach( function(def, idx) {
				var chart = self.charts[def.id];
				if (find_object( chart.layers, { id: server.id } )) return; // sanity
				
				chart.addLayer({
					id: server.id,
					title: self.getNiceServerText(server),
					data: self.getMonitorChartData(resp.rows, def),
					color: server.color,
					opacity: server.offline ? 0.5 : 1.0,
					hidden: !self.visibleServerIDs[ server.id ]
				});
				
				var rows = chart.layers[ chart.layers.length - 1 ].data;
				for (var idx = 0, len = rows.length; idx < len; idx++) {
					var row = rows[idx];
					if (!row.label && (row.x == epoch_minute)) {
						row.label = { "text": config.ui.labels.snapshot_chart_marker, "color": "gray", "tooltip": false };
						idx = len;
					}
				}
			}); // foreach mon
			
			// call debounced update on process and connection tables
			self.renderContainerTableDebounce();
			self.renderProcessTableDebounce();
			self.renderConnectionTableDebounce();
			
			// execute another request if more are pending
			requestAnimationFrame( self.manageServerRequests.bind(self) );
			
		}, handleError); // api.get
	}
	
	showDeleteSnapshotDialog() {
		// delete snapshot invocation after user confirmation
		var self = this;
		var snapshot = this.snapshot;
		
		Dialog.confirmDanger( 'delete_snapshot', config.ui.messages.delete_snapshot_confirm, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (!result) return;
			app.clearError();
			Dialog.showProgress( 1.0, 'delete_snapshot' );
			
			app.api.post( 'app/delete_snapshot', { id: snapshot.id }, function(resp) {
				Dialog.hideProgress();
				app.showMessage('success', substitute(config.ui.messages.snapshot_deleted, { id: encode_entities(snapshot.id) }));
				
				if (!self.active) return; // sanity
				
				Nav.go('#Snapshots?sub=list');
			} ); // api.post
		} ); // confirm
	}
	
	onPageUpdate(pcmd, pdata) {
		// refresh things as needed
		if ((this.args.sub == 'list') && (pcmd == 'bulk_delete_completed')) {
			app.cacheBust = hires_time_now();
			this.doSearch();
		}
	}
	
	onDeactivate() {
		// called when page is deactivated
		this.div.html( '' );
		
		delete this.lastSearchResp;
		delete this.snapshots;
		delete this.snapshot;
		delete this.alerts;
		delete this.jobs;
		delete this.tables;
		delete this.donutDashUnits;
		delete this.chartZoom;
		delete this.serverQueue;
		delete this.serverRequestsInFlight;
		delete this.serverRequestsMax;
		
		// destroy charts if applicable (view page)
		if (this.charts) {
			for (var key in this.charts) {
				this.charts[key].destroy();
			}
			delete this.charts;
		}
		
		return true;
	}
	
};
