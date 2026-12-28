// Alerts Page

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Alerts = class Alerts extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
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
		// alert history / search
		var self = this;
		var args = this.args;
		
		if (!args.offset) args.offset = 0;
		if (!args.limit) args.limit = config.items_per_page;
		
		app.setWindowTitle('alert_invocations');
		app.setHeaderTitle('alert_invocations');
		
		var html = '';
		html += '<div class="box" style="border:none;">';
		html += '<div class="box_content" style="padding:20px;">';
			
			// options
			html += '<div id="d_s_adv" class="form_grid" style="margin-bottom:25px">';
				
				// alert
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_sa_alert',
						content: this.getFormMenuSingle({
							id: 'fe_sa_alert',
							options: [['', config.ui.menu_bits.any_alert]].concat( app.alerts ),
							value: args.alert || '',
							default_icon: 'bell-outline',
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// server
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_sa_server',
						content: this.getFormMenuSingle({
							id: 'fe_sa_server',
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
						id: 'd_sa_group',
						content: this.getFormMenuSingle({
							id: 'fe_sa_group',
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
						id: 'd_sa_date',
						content: this.getFormMenuSingle({
							id: 'fe_sa_date',
							options: date_items.map( function(item) { 
								return item[0] ? { id: item[0], title: item[1], icon: 'calendar-range' } : item; 
							} ).concat([ { id: 'custom', title: config.ui.menu_bits.custom_date, icon: 'cog-outline' } ]),
							value: args.date,
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// sort
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_sa_sort',
						content: this.getFormMenuSingle({
							id: 'fe_sa_sort',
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
		
		SingleSelect.init( this.div.find('#fe_sa_alert, #fe_sa_server, #fe_sa_group, #fe_sa_date, #fe_sa_sort') );
		// $('.header_search_widget').hide();
		
		this.div.find('#fe_sa_alert, #fe_sa_server, #fe_sa_group, #fe_sa_date, #fe_sa_sort').on('change', function() {
			if (this.value == 'custom') self.showDateRangePicker( self.navSearch.bind(self) );
			else self.navSearch();
		});
		
		// this.doSearch();
		setTimeout( function() { 
			// do this in another thread to ensure that Nav.loc is updated
			// not to mention user_nav
			self.doSearch();
		}, 1 );
		
		return true;
	}
	
	getSearchArgs() {
		// get form values, return search args object
		var args = {};
		
		var alert = this.div.find('#fe_sa_alert').val();
		if (alert) args.alert = alert;
		
		var server = this.div.find('#fe_sa_server').val();
		if (server) args.server = server;
		
		var group = this.div.find('#fe_sa_group').val();
		if (group) args.group = group;
		
		var date = this.div.find('#fe_sa_date').val();
		if (date) {
			args.date = date;
			if (date == 'custom') {
				args.start = this.args.start || yyyy_mm_dd(0, '-');
				args.end = this.args.end || yyyy_mm_dd(0, '-');
			}
		}
		
		var sort = this.div.find('#fe_sa_sort').val();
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
		
		if (args.alert) query += ' alert:' + args.alert;
		if (args.server) query += ' server:' + args.server;
		if (args.group) query += ' groups:' + args.group;
		
		if (args.date) {
			query += ' ' + this.getDateRangeQuery('start', args.date);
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
		
		app.api.get( 'app/search_alerts', sopts, this.receiveResults.bind(this) );
	}
	
	receiveResults(resp) {
		// receive search results
		var self = this;
		var $results = this.div.find('#d_search_results');
		var html = '';
		
		if (!this.active) return; // sanity
		
		this.lastSearchResp = resp;
		this.alerts = [];
		if (resp.rows) this.alerts = resp.rows;
		
		var grid_args = {
			id: 't_alert_invocations',
			resp: resp,
			class: 'data_grid alert_invo_grid',
			offset: this.args.offset || 0,
			limit: this.args.limit,
			pagination_link: '$P().searchPaginate',
			primary: true
		};
		
		html += '<div class="box">';
		
		html += '<div class="box_title" style="' + (this.alerts.length ? 'padding-bottom:10px' : '') + '">';
			html += this.getSearchArgs() ? config.ui.titles.search_results : config.ui.titles.all_alerts;
			html += '<div class="clear"></div>';
		html += '</div>';
		
		html += '<div class="box_content table">';
		
		html += this.getPaginatedGrid( grid_args, function(item, idx) {
			return [
				'<b>' + self.getNiceAlertID(item, true) + '</b>',
				self.getNiceAlert(item.alert, false),
				encode_entities(item.message),
				self.getNiceServer(item.server, false),
				self.getNiceAlertStatus(item),
				self.getRelativeDateTime(item.date),
				self.getNiceAlertElapsedTime(item, true, true)
			];
		} );
		
		if (this.alerts.length && (app.hasPrivilege('admin') || !app.isUserLimited())) {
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
		var sopts = { index: 'alerts', query };
		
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
		
		this.show_bulk_search_export_dialog('bulk_export_alerts', sopts);
	}
	
	do_bulk_delete() {
		// start bulk delete job after danger confirmation
		var total = this.lastSearchResp.list.length;
		var args = this.args;
		var query = this.getSearchQuery(args);
		
		var message = substitute(config.ui.messages.bulk_delete_confirm, { count: commify(total) });
		Dialog.confirmDanger( 'delete_all_alerts', message, ['trash-can', config.ui.buttons.delete_all_confirm], function(result) {
			if (!result) return;
			app.clearError();
			Dialog.showProgress( 1.0, 'start_bulk_delete' );
			
			app.api.post( 'app/bulk_search_delete', { index: 'alerts', query: query || '*' }, function(resp) {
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
		
		this.alert = null;
		this.def = null;
		
		this.loading();
		app.api.get( 'app/get_alert_invocations', { ids: args.id }, this.receive_alert.bind(this), this.fullPageError.bind(this) );
		return true;
	}
	
	receive_alert(resp) {
		// render alert details
		var html = '';
		
		// make sure page is still active (API may be slow)
		if (!this.active) return;
		
		var alert = this.alert = resp.alerts.shift();
		if (!alert) return this.doFullPageError( substitute(config.ui.errors.alert_invocation_not_found, { id: encode_entities(this.args.id) }) );
		
		var def = this.def = find_object( app.alerts, { id: alert.alert } );
		if (!def) def = { title: '(' + alert.alert + ')' };
		
		// var icon = '<i class="mdi mdi-' + (alert.active ? 'progress-alert' : 'alert-circle-outline') + '">&nbsp;</i>';
		
		app.setHeaderNav([
			'alert_invocations',
			{ icon: (alert.active ? 'progress-alert' : 'alert-circle-outline'), title: config.ui.nav.alert_details.title }
		]);
		
		// app.setHeaderTitle( icon + 'Alert Details' );
		app.setWindowTitle( substitute(config.ui.titles.viewing_alert, { title: def.title }) );
		
		html += '<div class="box">';
			
			html += '<div class="box_title grid">';
				html += `<div class="btg_title">${encode_entities(alert.message)}</div>`;
				html += '<div class="btg_buttons">';
					if (app.hasPrivilege('create_tickets') && app.hasPrivilege('edit_tickets')) {
						html += `<div class="button icon secondary mobile_hide" title="${encode_attrib_entities(config.ui.tooltips.create_ticket)}" onClick="$P().doCreateTicket()"><i class="mdi mdi-text-box-plus-outline"></i></div>`;
					}
					if (app.hasPrivilege('edit_tickets')) {
						html += `<div class="button icon secondary mobile_hide" title="${encode_attrib_entities(config.ui.tooltips.add_to_ticket)}" onClick="$P().doAddToTicket()"><i class="mdi mdi-text-box-search-outline"></i></div>`;
					}
					if (app.hasPrivilege('delete_alerts')) {
						html += `<div class="button icon danger" title="${encode_attrib_entities(config.ui.tooltips.delete_alert)}" onClick="$P().showDeleteAlertDialog()"><i class="mdi mdi-trash-can-outline"></i></div>`;
					}
				html += '</div>';
			html += '</div>'; // box_title
			
			html += '<div class="box_content table">';
				html += '<div class="summary_grid">';
				
					// row 1
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.alert_id}</div>`;
						html += '<div class="info_value monospace">' + this.getNiceCopyableID(alert.id) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.alert_definition}</div>`;
						html += '<div class="info_value">' + this.getNiceAlert(alert.alert, true) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.server}</div>`;
						html += '<div class="info_value">' + this.getNiceServer(alert.server, true) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.date_time}</div>`;
						html += '<div class="info_value">' + this.getRelativeDateTime( alert.date ) + '</div>';
					html += '</div>';
					
					// row 2
					html += '<div class="overflow">';
						html += `<div class="info_label">${config.ui.labels.status}</div>`;
						html += '<div class="info_value overflow" style="font-weight:normal;">' + this.getNiceAlertStatus(alert) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.expression}</div>`;
						html += '<div class="info_value monospace">' + encode_entities(alert.exp) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.groups}</div>`;
						html += '<div class="info_value">' + this.getNiceGroupList(alert.groups) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.duration}</div>`;
						html += '<div class="info_value">' + this.getNiceAlertElapsedTime( alert ) + '</div>';
					html += '</div>';
					
				html += '</div>'; // summary grid
			html += '</div>'; // box content
		html += '</div>'; // box
		
		// snapshots
		html += '<div class="box toggle" id="d_va_snapshots">';
			html += '<div class="box_title">';
				html += `<i></i><span>${config.ui.titles.alert_snapshots}</span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// tickets
		html += '<div class="box toggle" id="d_va_tickets" style="display:none">';
			html += '<div class="box_title">';
				html += `<i></i><span>${config.ui.titles.alert_tickets}</span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// jobs
		html += '<div class="box toggle" id="d_va_jobs">';
			html += '<div class="box_title">';
				html += `<i></i><span>${config.ui.titles.alert_jobs}</span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// actions
		html += '<div class="box toggle" id="d_va_actions">';
			html += '<div class="box_title">';
				html += `<i></i><span>${config.ui.titles.alert_actions}</span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// history
		html += '<div class="box toggle" id="d_va_history">';
			html += '<div class="box_title">';
				html += `<i></i><span>${config.ui.titles.alert_history}</span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// day graph
		html += '<div class="box toggle" id="d_alert_day_graph" style="display:none">';
			html += '<div class="box_title">';
				html += `<i></i><span>${config.ui.titles.alert_history_day_graph}</span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		this.div.html(html).buttonize();
		
		this.getAlertSnapshots();
		this.getAlertTickets();
		this.getAlertJobs();
		this.renderAlertActions();
		this.getAlertHistory();
		this.setupAlertHistoryDayGraph();
		this.setupToggleBoxes();
	}
	
	doCreateTicket() {
		// create new ticket and attach to alert
		var self = this;
		var alert = this.alert;
		var def = this.def;
		var btn = ['text-box-plus-outline', config.ui.buttons.create_ticket];
		var html = '';
		
		var ticket_template = app.config.new_ticket_template || {};
		
		var nice_server = this.getNiceServerText(alert.server);
		var new_subject = substitute(config.ui.titles.alert_ticket_subject, { title: def.title, server: nice_server });
		
		html += `<div class="dialog_intro">${config.ui.intros.alert_create_ticket}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// subject
		html += this.getFormRow({
			id: 'd_nt_subject',
			content: this.getFormText({
				id: 'fe_nt_subject',
				// spellcheck: 'false',
				value: new_subject
			})
		});
		
		// type
		html += this.getFormRow({
			id: 'd_nt_type',
			content: this.getFormMenuSingle({
				id: 'fe_nt_type',
				options: config.ui.menus.ticket_types,
				value: 'issue',
				// 'data-shrinkwrap': 1
			})
		});
		
		// assignees
		html += this.getFormRow({
			id: 'd_nt_assignees',
			content: this.getFormMenuMulti({
				id: 'fe_nt_assignees',
				options: app.users.map( function(user) { return { id: user.username, title: user.full_name, icon: user.icon || 'account' }; } ),
				values: [ app.username ],
				auto_add: true,
				// 'data-shrinkwrap': 1
			})
		});
		
		// tags
		html += this.getFormRow({
			id: 'd_nt_tags',
			content: this.getFormMenuMulti({
				id: 'fe_nt_tags',
				options: app.tags,
				values: [],
				// 'data-shrinkwrap': 1
			})
		});
		
		// due
		html += this.getFormRow({
			id: 'd_nt_due_preset',
			content: this.getFormMenuSingle({
				id: 'fe_nt_due_preset',
				options: config.ui.menus.new_ticket_dues,
				value: ticket_template.due || '',
				auto_add: true,
				// 'data-shrinkwrap': 1
			})
		});
		
		html += '</div>';
		Dialog.confirm( 'create_new_ticket', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var ticket = {
				subject: $('#fe_nt_subject').val().trim(),
				template: 'alert', // generate ticket body from template
				alert: alert.id,
				type: $('#fe_nt_type').val(),
				status: 'open',
				category: '',
				assignees: $('#fe_nt_assignees').val(),
				cc: ticket_template.cc || [],
				notify: ticket_template.notify || [],
				events: [],
				tags: $('#fe_nt_tags').val(),
				due: $('#fe_nt_due_preset').val(),
				server: alert.server || ''
			};
			if (!ticket.subject.length) return app.badField('#fe_nt_subject');
			
			Dialog.showProgress( 1.0, 'create_ticket' );
			
			app.api.post( 'app/create_ticket', ticket, function(resp) {
				// now add new ticket id to alert
				ticket = resp.ticket;
				
				if (!alert.tickets) alert.tickets = [];
				alert.tickets.push( ticket.id );
				
				app.api.post( 'app/manage_alert_invocation_tickets', { id: alert.id, tickets: alert.tickets }, function(resp) {
					Dialog.hideProgress();
					app.cacheBust = hires_time_now();
					app.showMessage('success', 'ticket_created');
					
					// Note: We MUST nav to the ticket id here, as the rest is being indexed in the background
					Nav.go('Tickets?sub=view&id=' + ticket.id);
				} ); // api.post (mjt)
			} ); // api.post (ct)
		}); // Dialog.confirm
		
		MultiSelect.init( $('#fe_nt_assignees, #fe_nt_tags') );
		SingleSelect.init( $('#fe_nt_type, #fe_nt_due_preset') );
		Dialog.autoResize();
		
		$('#fe_nt_subject').focus().get(0).setSelectionRange( new_subject.length, new_subject.length );
	}
	
	doAddToTicket() {
		// attach alert to existing ticket
		var self = this;
		var alert = this.alert;
		var btn = ['text-box-plus-outline', config.ui.buttons.add_to_ticket];
		var html = '';
		var tickets = [];
		
		html += `<div class="dialog_intro">${config.ui.intros.alert_add_to_ticket}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// ticket picker
		html += this.getFormRow({
			id: 'd_ad_ticket',
			content: this.getFormMenuSingle({
				id: 'fe_ad_ticket',
				options: [ { id: '', title: config.ui.menu_bits.generic_loading } ],
				default_icon: 'text-box-outline',
				value: ''
			})
		});
		
		html += '</div>';
		Dialog.confirm( 'add_to_ticket', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var ticket_id = $('#fe_ad_ticket').val();
			if (!ticket_id) return app.badField('#fe_ad_ticket');
			
			if (!alert.tickets) alert.tickets = [];
			if (alert.tickets.includes(ticket_id)) return app.badField('#fe_ad_ticket', config.ui.errors.alert_ticket_already_attached);
			
			alert.tickets.push( ticket_id );
			
			Dialog.showProgress( 1.0, 'update_ticket' );
			
			app.api.post( 'app/manage_alert_invocation_tickets', { id: alert.id, tickets: alert.tickets }, function(resp) {
				// all done
				Dialog.hideProgress();
				app.cacheBust = hires_time_now();
				app.showMessage('success', 'alert_added_to_ticket');
				
				// Note: We MUST nav to the ticket id here, as the rest is being indexed in the background
				Nav.go('Tickets?sub=view&id=' + ticket_id);
			} ); // api.post
		}); // Dialog.confirm
		
		SingleSelect.init('#fe_ad_ticket');
		Dialog.autoResize();
		
		// ticket search
		app.api.get( 'app/search_tickets', { query: 'status:open', limit: config.alt_items_per_page }, function(resp) {
			tickets = resp.rows || [];
			
			var items = (resp.rows || []).map( function(ticket) {
				return { id: ticket.id, title: substitute(config.ui.menu_bits.ticket_number_subject, { number: ticket.num, subject: ticket.subject }) };
			} );
			
			if (!items.length) {
				$('#fe_ad_ticket').html( render_menu_options( [{ id: '', title: config.ui.menu_bits.no_tickets_found }], '' ) ).trigger('change');
				return;
			}
			
			// change menu items and fire onChange event for redraw
			$('#fe_ad_ticket').html( render_menu_options( items, items[0].id ) ).trigger('change');
		} ); // api.get
	}
	
	getAlertSnapshots() {
		// fetch snapshots associated with alert
		var self = this;
		var alert = this.alert;
		
		var opts = {
			query: 'alerts:' + alert.id,
			offset: 0,
			limit: config.items_per_page, // no pagination, so this is just a sanity limit
			sort_by: '_id',
			sort_dir: -1,
			ttl: 1
		};
		
		app.api.get( 'app/search_snapshots', opts, function(resp) {
			self.snapshots = resp.rows || [];
			self.renderAlertSnapshots();
		});
	}
	
	renderAlertSnapshots() {
		// render details on alert snapshots
		var self = this;
		var alert = this.alert;
		
		// make sure page is still active (API may be slow)
		if (!this.active) return;
		
		if (!this.snapshots || !this.snapshots.length) {
			$('#d_va_snapshots').hide();
			return;
		}
		
		var snapshots = this.snapshots;
		var html = '';
		
		var grid_args = {
			id: 't_va_snapshots',
			rows: snapshots,
			class: 'data_grid snapshot_grid'
		};
		
		html += this.getBasicGrid( grid_args, function(item, idx) {
			if (!item.data) item.data = {}; // sanity
			if (!item.data.memory) item.data.memory = {}; // sanity
			
			return [
				'<b>' + self.getNiceSnapshotID(item, true) + '</b>',
				self.getNiceSnapshotSource(item),
				self.getNiceServer(item.server || alert.server, true),
				get_text_from_seconds(item.data.uptime_sec || 0, true, true),
				item.data.load.map( function(value) { return short_float(value); } ).join(', '),
				get_text_from_bytes(item.data.memory.available || 0),
				self.getRelativeDateTime(item.date)
			];
		}); // grid
		
		$('#d_va_snapshots > div.box_content').html( html );
		$('#d_va_snapshots').show();
	}
	
	getAlertTickets() {
		// load ticket info for display
		var self = this;
		var alert = this.alert;
		
		if (!alert.tickets || !alert.tickets.length) {
			this.div.find('#d_va_tickets').hide();
			return;
		}
		
		app.api.get( 'app/get_tickets', { ids: alert.tickets }, function(resp) {
			self.tickets = resp.tickets || [];
			self.renderAlertTickets();
		});
	}
	
	renderAlertTickets() {
		// render tickets in table
		var self = this;
		var tickets = this.tickets;
		var na = config.ui.labels.not_available;
		var html = '';
		
		if (!tickets.length) {
			this.div.find('#d_va_tickets').hide();
			return;
		}
		
		var grid_args = {
			id: 't_va_tickets',
			rows: tickets,
			class: 'data_grid ticket_grid'
		};
		
		html += this.getBasicGrid( grid_args, function(ticket, idx) {
			var actions = [
				`<button class="link danger" onClick="$P().doRemoveTicket(${idx})"><b>${config.ui.links.remove}</b></button>`
			];
			
			// handle deleted tickets (should be rare, as they're cleaned up in background)
			if (ticket.err) return [
				'<div class="monospace">#</div>',
				config.ui.labels.ticket_was_deleted,
				na, // type
				na, // status
				na, // assignees
				na, // tags
				na, // created
				'<span class="nowrap">' + actions.join(' | ') + '</span>'
			];
			
			return [
				'<div class="monospace">#' + ticket.num + '</div>',
				self.getNiceTicket(ticket, true),
				self.getNiceTicketType(ticket.type),
				self.getNiceTicketStatus(ticket.status),
				self.getNiceUserList(ticket.assignees, app.isAdmin()),
				self.getNiceTagList( ticket.tags, false ),
				self.getRelativeDateTime( ticket.created, true ),
				'<span class="nowrap">' + actions.join(' | ') + '</span>'
			];
		});
		
		this.div.find('#d_va_tickets > .box_content').html(html);
		this.div.find('#d_va_tickets').show();
	}
	
	doRemoveTicket(idx) {
		// remove ticket from alert
		var self = this;
		var alert = this.alert;
		var ticket = this.tickets[idx];
		
		var message = substitute(config.ui.messages.remove_alert_ticket_confirm, { subject: encode_entities(ticket.subject) });
		Dialog.confirmDanger( 'remove_ticket', message, ['trash-can', config.ui.buttons.remove], function(result) {
			if (!result) return;
			app.clearError();
			Dialog.showProgress( 1.0, 'remove_ticket' );
			
			// remove our ticket id from the alert ticket list
			var new_tickets = alert.tickets.filter( function(ticket_id) { return ticket_id != ticket.id } );
			
			app.api.post( 'app/manage_alert_invocation_tickets', { id: alert.id, tickets: new_tickets }, function(resp) {
				Dialog.hideProgress();
				app.cacheBust = hires_time_now();
				alert.tickets = new_tickets;
				app.showMessage('success', 'ticket_removed');
				self.getAlertTickets();
			} ); // api.post
		} ); // confirm
	}
	
	getAlertJobs() {
		// fetch info about all alert jobs
		var self = this;
		var alert = this.alert;
		
		if (!alert.jobs || !alert.jobs.length) {
			this.jobs = [];
			return this.renderAlertJobs();
		}
		
		app.api.get( 'app/get_jobs', { ids: alert.jobs }, function(resp) {
			self.jobs = resp.jobs || [];
			self.renderAlertJobs();
		});
	}
	
	renderAlertJobs() {
		// render alert jobs
		var self = this;
		var html = '';
		
		// make sure page is still active (API may be slow)
		if (!this.active) return;
		
		var grid_args = {
			id: 't_va_jobs',
			rows: this.jobs,
			class: 'data_grid job_history_grid'
		};
		
		html += this.getBasicGrid( grid_args, function(job, idx) {
			if (job.err) {
				var na = config.ui.labels.not_available;
				return [ config.ui.labels.job_deleted, na, na, na, na, na, na ];
			}
			
			var tds = [
				'<b>' + self.getNiceJob(job, true) + '</b>',
				// self.getNiceServer(job.server, true),
				self.getNiceJobEvent(job, true),
				self.getNiceJobSource(job),
				self.getShortDateTime( job.started ),
				self.getNiceJobElapsedTime(job, true),
				self.getNiceJobAvgCPU(job) + ' / ' + self.getNiceJobAvgMem(job),
				self.getNiceJobResult(job),
				// '<a href="#Job?id=' + job.id + '">Details</a>'
			];
			
			if (job.suspended) tds.className = 'suspended';
			else if (job.category) {
				var category = find_object( app.categories, { id: job.category } );
				if (category && category.color) tds.className = 'clr_' + category.color;
			}
			
			return tds;
		} );
		
		this.div.find('#d_va_jobs > .box_content').html( html );
	}
	
	renderAlertActions() {
		// render details on executed alert actions
		var self = this;
		var alert = this.alert;
		if (!this.active) return; // sanity
		
		// we're only interested in actions that actually fired (and aren't hidden)
		var actions = this.actions = (alert.actions || []).filter( function(action) { return !!(action.date && !action.hidden); } );
		
		// decorate actions with idx, for linking
		actions.forEach( function(action, idx) { action.idx = idx; } );
		
		if (!actions.length) {
			$('#d_va_actions').hide();
			return;
		}
		
		var html = '';
		
		var grid_args = {
			id: 't_va_actions',
			rows: sort_by(actions, 'condition', { dir: -1 }), // sort in place, so idx works below
			class: 'data_grid action_grid'
		};
		
		html += this.getBasicGrid( grid_args, function(item, idx) {
			var disp = self.getJobActionDisplayArgs(item, true); // condition, type, text, desc, icon
			
			var link = '';
			if (item.loc) link = `Nav.go('${item.loc}')`;
			else if (item.description || item.details) link = `$P().viewActionDetails(${idx})`;
			
			var view_details = config.ui.labels.not_available;
			if (link) view_details = `<button class="link" onClick="${link}">${config.ui.links.view_details}</button>`;
			
			return [
				'<button class="link nowrap" onClick="' + link + '"><b><i class="mdi mdi-' + disp.condition.icon + '"></i>' + disp.condition.title + '</b></button>',
				'<i class="mdi mdi-' + disp.icon + '">&nbsp;</i>' + disp.type,
				self.getNiceActionSource(item.source || 'alert'),
				disp.desc,
				self.getRelativeDateTime(item.date, true),
				'<i class="mdi mdi-clock-check-outline">&nbsp;</i>' + get_text_from_ms_round( Math.floor(item.elapsed_ms), true),
				self.getNiceActionResult(item),
				'<b>' + view_details + '</b>'
			];
		}); // grid
		
		$('#d_va_actions > div.box_content').html( html );
		$('#d_va_actions').show();
	}
	
	viewActionDetails(idx) {
		// popup dialog to show action results
		var self = this;
		var action = this.actions[idx];
		var disp = self.getJobActionDisplayArgs(action); // condition, type, text, desc, icon
		var details = action.details || "";
		
		if (action.description) {
			details = substitute(config.ui.pages.Alerts.action_result, { description: action.description }) + "\n\n" + details;
		}
		
		var title = substitute(config.ui.titles.alert_action_details, { type: disp.type });
		if (action.code) title = '<span style="color:var(--red);">' + title + '</span>';
		
		this.viewMarkdownAuto( title, details.trim() );
	}
	
	getAlertHistory() {
		// fetch history of alert on current server
		var self = this;
		var alert = this.alert;
		if (!this.alertHistoryOffset) this.alertHistoryOffset = 0;
		
		var opts = {
			query: 'alert:' + alert.alert + ' server:' + alert.server,
			offset: this.alertHistoryOffset,
			limit: config.alt_items_per_page,
			sort_by: '_id',
			sort_dir: -1,
			ttl: 1
		};
		
		app.api.get( 'app/search_alerts', opts, this.renderAlertHistory.bind(this));
	}
	
	renderAlertHistory(resp) {
		// render alert history
		var self = this;
		var html = '';
		
		// make sure page is still active (API may be slow)
		if (!this.active) return;
		
		var grid_args = {
			id: 't_alert_invocations',
			resp: resp,
			offset: 0,
			limit: config.alt_items_per_page,
			sort_by: '_id',
			sort_dir: -1,
			class: 'data_grid alert_grid',
			pagination_link: '$P().alertHistoryNav'
		};
		
		html += this.getPaginatedGrid( grid_args, function(item, idx) {
			return [
				'<b>' + self.getNiceAlertID(item, true) + '</b>',
				self.getNiceAlert(item.alert, true),
				encode_entities(item.message),
				self.getNiceServer(item.server, true),
				self.getNiceAlertStatus(item),
				self.getRelativeDateTime(item.date),
				self.getNiceAlertElapsedTime(item, true, true)
			];
		}); // grid
		
		$('#d_va_history > div.box_content').removeClass('loading').html( html );
	}
	
	alertHistoryNav(offset) {
		// intercept click on history table pagination nav
		this.alertHistoryOffset = offset;
		this.div.find('#d_va_history > .box_content').addClass('loading');
		this.getAlertHistory();
	}
	
	showDeleteAlertDialog() {
		// delete alert invocation after user confirmation
		var self = this;
		var alert = this.alert;
		
		Dialog.confirmDanger( 'delete_alert', config.ui.messages.delete_alert_invocation_confirm, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (!result) return;
			app.clearError();
			Dialog.showProgress( 1.0, 'delete_alert' );
			
			app.api.post( 'app/delete_alert_invocation', { id: alert.id }, function(resp) {
				Dialog.hideProgress();
				app.showMessage('success', substitute(config.ui.messages.alert_invocation_deleted, { id: encode_entities(alert.id) }));
				
				if (!self.active) return; // sanity
				
				Nav.go('#Alerts?sub=list');
			} ); // api.post
		} ); // confirm
	}
	
	onPageUpdate(pcmd, pdata) {
		// received update specifically for this page
		if ((this.args.sub == 'list') && (pcmd == 'bulk_delete_completed')) {
			app.cacheBust = hires_time_now();
			this.doSearch();
		}
	}
	
	onDataUpdate(key, data) {
		// refresh things as needed
		if (key == 'activeAlerts') {
			if ((this.args.sub == 'list') && !this.args.offset) {
				this.doSearch();
			}
			else if (this.args.sub == 'view') {
				app.api.get( 'app/get_alert_invocations', { ids: this.args.id }, this.receive_alert.bind(this) );
			}
		}
	}
	
	onDeactivate() {
		// called when page is deactivated
		this.div.html( '' );
		
		delete this.lastSearchResp;
		delete this.alerts;
		delete this.alert;
		delete this.def;
		delete this.snapshots;
		delete this.jobs;
		delete this.tickets;
		
		return true;
	}
	
};
