// Admin Page -- Group Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Groups = class Groups extends Page.ServerUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'eg';
		
		// debounce for view sub
		this.applyServerTableFiltersDebounce = debounce( this.applyServerTableFilters.bind(this), 250 );
		this.renderContainerTableDebounce = debounce( this.renderGroupContainerTable.bind(this), 1000 );
		this.renderProcessTableDebounce = debounce( this.renderGroupProcessTable.bind(this), 1000 );
		this.renderConnectionTableDebounce = debounce( this.renderGroupConnectionTable.bind(this), 1000 );
		this.heavyStatusUpdateViewDebounce = debounce( this.heavyStatusUpdateView.bind(this), 1000 );
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		
		// WIP:
		// if (!this.requireAnyPrivilege('create_groups', 'edit_groups', 'delete_groups')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show group list
		app.setWindowTitle('group_list');
		app.setHeaderTitle('group_list');
		
		// this.loading();
		// app.api.post( 'app/get_groups', copy_object(args), this.receive_groups.bind(this) );
		
		// kill drag operation if in progress (i.e. from onDataUpdate)
		this.cancelGridDrag( this.div.find('div.data_grid') );
		
		// use groups in app cache
		this.receive_groups({
			code: 0,
			rows: app.groups,
			list: { length: app.groups.length }
		});
	}
	
	receive_groups(resp) {
		// receive all groups from server, render them sorted
		var self = this;
		var html = '';
		
		if (!resp.rows) resp.rows = [];
		this.groups = resp.rows;
		
		var drag_handle = app.isGroupLimited() ? '<div class="td_drag_handle" style="cursor:default"><i class="mdi mdi-drag-horizontal"></i></div>' : 
			`<div class="td_drag_handle" draggable="true" title="${encode_attrib_entities(config.ui.tooltips.drag_to_reorder)}"><i class="mdi mdi-drag-horizontal"></i></div>`;
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.server_groups;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .group_grid in responsive.css.
		var grid_opts = {
			id: 't_gl_groups',
			rows: this.groups,
			class: 'data_grid group_grid',
			grid_template_columns: 'min-content auto auto auto auto auto auto auto'
		};
		
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var actions = [];
			if (app.hasPrivilege('edit_groups')) actions.push( `<button class="link" onClick="$P().edit_group(${idx})"><b>${config.ui.links.edit}</b></button>` );
			if (app.hasPrivilege('delete_groups')) actions.push( `<button class="link danger" onClick="$P().delete_group(${idx})"><b>${config.ui.links.delete}</b></button>` );
			
			var nice_match = '';
			if (item.hostname_match == '(?!)') nice_match = config.ui.labels.no_hostname_match;
			else nice_match = '<span class="regexp">/' + item.hostname_match + '/</span>';
			
			var servers = Object.values(app.servers).filter( function(server) {
				return server.groups && server.groups.includes(item.id);
			} );
			
			var tds = [
				drag_handle,
				'<b>' + self.getNiceGroup(item, true) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				'<span id="s_grp_servers_' + item.id + '">' + commify( servers.length ) + '</span>',
				nice_match,
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="'+self.getNiceDateTimeText(item.created)+'">'+self.getNiceDate(item.created)+'</span>',
				actions.join(' | ') || '-'
			];
			// if (app.isGroupLimited()) tds.shift();
			
			return tds;
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_groups', 'edit_groups')) html += `<div class="button mobile_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>${config.ui.buttons.import_file}</span></div>`;
			html += `<div class="button mobile_collapse" onClick="$P().do_sort()"><i class="mdi mdi-sort">&nbsp;</i><span>${config.ui.buttons.sort_items}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>${config.ui.buttons.revision_history}</span></div>`;
			if (app.hasPrivilege('create_groups')) html += `<div class="button default" id="btn_new" onClick="$P().do_new_from_list()"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>${config.ui.buttons.new_group}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
		
		if (!app.isGroupLimited()) this.setupDraggableGrid({
			table_sel: this.div.find('div.data_grid'), 
			handle_sel: 'div.td_drag_handle', 
			drag_ghost_sel: 'div:nth-child(2)', 
			drag_ghost_x: 5, 
			drag_ghost_y: 10, 
			callback: this.group_move.bind(this)
		});
	}
	
	update_server_counts() {
		// update server counters per group (called when servers change)
		this.groups.forEach( function(item) {
			var servers = Object.values(app.servers).filter( function(server) {
				return server.groups && server.groups.includes(item.id);
			} );
			$('#s_grp_servers_' + item.id).html( commify(servers.length) );
		} );
	}
	
	group_move($rows) {
		// a drag operation has been completed
		var items = [];
		
		$rows.each( function(idx) {
			var $row = $(this);
			items.push({
				id: $row.attr('data-id'), // keep numeric-looking IDs as strings
				sort_order: idx
			});
		});
		
		var data = {
			items: items
		};
		app.api.post( 'app/multi_update_group', data, function(resp) {
			// done
		} );
	}
	
	do_sort() {
		// pop dialog to allow the user to select a single-time sort
		var self = this;
		var btn = ['sort', config.ui.buttons.apply_sort];
		var html = '';
		
		html += `<div class="dialog_intro">${config.ui.intros.sort_groups}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// sort options
		html += this.getFormRow({
			id: 'd_gl_sort',
			content: this.getFormMenuSingle({
				id: 'fe_gl_sort',
				value: ''
			})
		});
		
		html += '</div>';
		
		Dialog.confirm( 'sort_groups', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var sort_method = $('#fe_gl_sort').val();
			var groups = deep_copy_object( self.groups );
			
			// perform sort on temp copy
			switch (sort_method) {
				case 'title_asc':
					groups.sort( function(a, b) {
						return a.title.toLowerCase().localeCompare( b.title.toLowerCase() );
					} );
				break;
				
				case 'title_desc':
					groups.sort( function(a, b) {
						return b.title.toLowerCase().localeCompare( a.title.toLowerCase() );
					} );
				break;
				
				case 'author_asc':
					groups.sort( function(a, b) {
						return a.username.toLowerCase().localeCompare( b.username.toLowerCase() );
					} );
				break;
				
				case 'author_desc':
					groups.sort( function(a, b) {
						return b.username.toLowerCase().localeCompare( a.username.toLowerCase() );
					} );
				break;
				
				case 'date_desc':
					sort_by( groups, 'created', { type: 'number', dir: -1 } );
				break;
				
				case 'date_asc':
					sort_by( groups, 'created', { type: 'number', dir: 1 } );
				break;
			} // switch
			
			// compose request for multi_update_category api
			var req = {
				items: groups.map( function(group, idx) {
					return { id: group.id, sort_order: idx };
				} )
			};
			
			Dialog.showProgress( 1.0, 'sort_groups' );
			
			app.api.post( 'app/multi_update_group', req, function(resp) {
				Dialog.hideProgress();
				if (!self.active) return; // sanity
				
				app.showMessage('success', 'groups_sorted');
			} ); // api.post
		}); // Dialog.confirm
		
		SingleSelect.init( $('#fe_gl_sort') );
		Dialog.autoResize();
	}
	
	do_new_from_list() {
		// start new group
		this.edit_group(-1);
	}
	
	edit_group(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Groups?sub=edit&id=' + this.groups[idx].id );
		else Nav.go( '#Groups?sub=new' );
	}
	
	delete_group(idx) {
		// delete group from search results
		this.group = this.groups[idx];
		this.show_delete_group_dialog();
	}
	
	go_history() {
		Nav.go( '#Groups?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([ 'group_list', 'group_revision_history' ]);
		app.setWindowTitle( config.ui.titles.group_revision_history );
		
		this.goRevisionHistory({
			activityType: 'groups',
			itemKey: 'group',
			editPageID: 'Groups',
			itemMenu: {
				label: '<i class="icon mdi mdi-lan">&nbsp;</i>' + config.ui.labels.group_filter,
				options: [['', config.ui.menu_bits.any_group]].concat( app.groups ),
				default_icon: 'server-network'
			}
		});
	}
	
	gosub_new(args) {
		// create new group
		var html = '';
		app.setWindowTitle('new_group');
		
		app.setHeaderNav([ 'group_list', 'new_group' ]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_server_group;
			html += `<div class="box_subtitle"><a href="#Groups?sub=list">${config.ui.links.back_to_group_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		this.group = {
			id: "",
			title: "",
			hostname_match: "",
			alert_actions: []
		};
		this.actions = this.group.alert_actions; // for action editor
		
		html += this.get_group_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button phone_collapse" onClick="$P().cancel_group_new()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save" id="btn_save" onClick="$P().do_new_group()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.create_group}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_eg_icon, #fe_eg_web_hook') );
		$('#fe_eg_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_group_new() {
		// cancel editing group and return to list
		$('.button.save').removeClass('primary');
		Nav.go( '#Groups?sub=list' );
	}
	
	do_new_group(force) {
		// create new group
		app.clearError();
		var group = this.get_group_form_json();
		if (!group) return; // error
		
		this.group = group;
		
		Dialog.showProgress( 1.0, 'create_group' );
		app.api.post( 'app/create_group', group, this.new_group_finish.bind(this) );
	}
	
	new_group_finish(resp) {
		// new group created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Groups?sub=list');
		app.showMessage('success', 'group_created');
	}
	
	gosub_edit(args) {
		// edit group subpage
		this.loading();
		app.api.post( 'app/get_group', { id: args.id }, this.receive_group.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_group(resp) {
		// edit existing group
		var html = '';
		
		if (this.args.rollback && this.rollbackData) {
			resp.group = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.group.revision }) );
		}
		
		this.group = resp.group;
		this.actions = this.group.alert_actions; // for action editor
		if (!this.active) return; // sanity
		
		app.setWindowTitle( substitute(config.ui.titles.editing_group, { title: this.group.title }) );
		
		app.setHeaderNav([
			'group_list',
			{ icon: this.group.icon || 'server-network', loc: '#Groups?sub=view&id=' + this.group.id, title: encode_entities(this.group.title) },
			'edit_group'
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += `<div class="button icon right secondary sm_hide" title="${encode_attrib_entities(config.ui.tooltips.job_history)}" onClick="$P().go_job_history()"><i class="mdi mdi-cloud-search-outline"></i></div>`;
			html += config.ui.titles.edit_group_details;
			html += `<div class="box_subtitle"><a href="#Groups?sub=view&id=${this.group.id}">${config.ui.links.back_to_group_view}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_group_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button cancel mobile_collapse" onClick="$P().cancel_group_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.close}</span></div>`;
			html += `<div class="button danger mobile_collapse" onClick="$P().show_delete_group_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>${config.ui.buttons.delete}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			// html += '<div class="button secondary mobile_collapse" onClick="$P().go_edit_history()"><i class="mdi mdi-history">&nbsp;</i><span>History...</span></div>';
			html += `<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_group()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.save_changes}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_eg_icon, #fe_eg_web_hook') );
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('group');
	}
	
	go_job_history() {
		// jump over to job history for group
		Nav.go( 'Search?group=' + this.group.id );
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var group = this.get_group_form_json();
		if (!group) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.group.name,
			dataType: 'group',
			api: this.args.id ? 'update_group' : 'create_group',
			data: group
		});
	}
	
	go_edit_history() {
		Nav.go( '#Groups?sub=history&id=' + this.group.id );
	}
	
	cancel_group_edit() {
		// cancel editing group and return to view
		$('.button.save').removeClass('primary');
		Nav.go( '#Groups?sub=view&id=' + this.group.id );
	}
	
	do_save_group() {
		// save changes to group
		app.clearError();
		var group = this.get_group_form_json();
		if (!group) return; // error
		
		this.group = group;
		
		Dialog.showProgress( 1.0, 'save_group' );
		app.api.post( 'app/update_group', group, this.save_group_finish.bind(this) );
	}
	
	save_group_finish(resp) {
		// new group saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// update in-memory copy, to prevent race condition on view page
		var idx = find_object_idx(app.groups, { id: this.group.id });
		if (idx > -1) {
			this.group.modified = app.epoch;
			this.group.revision++;
			merge_hash_into( app.groups[idx], this.group );
		}
		
		// Nav.go( '#Groups?sub=view&id=' + this.group.id );
		this.triggerSaveComplete();
		app.showMessage('success', 'group_saved');
	}
	
	show_delete_group_dialog() {
		// show dialog confirming group delete action
		var self = this;
		
		var message = substitute(config.ui.messages.group_delete_confirm, { title: encode_entities(this.group.title) });
		Dialog.confirmDanger( 'delete_group', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_group' );
				app.api.post( 'app/delete_group', self.group, self.delete_group_finish.bind(self) );
			}
		} );
	}
	
	delete_group_finish(resp) {
		// finished deleting group
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Groups?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.group_deleted, { title: encode_entities(this.group.title) }) );
	}
	
	get_group_edit_html() {
		// get html for editing an group (or creating a new one)
		var html = '';
		var group = this.group;
		
		if (group.id) {
			// group id
			html += this.getFormRow({
				id: 'd_eg_id',
				content: this.getFormText({
					id: 'fe_eg_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: group.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_eg_title',
			content: this.getFormText({
				id: 'fe_eg_title',
				spellcheck: 'false',
				value: group.title
			})
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_eg_icon',
			content: this.getFormMenuSingle({
				id: 'fe_eg_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: group.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// hostname_match
		html += this.getFormRow({
			id: 'd_eg_match',
			content: this.getFormText({
				id: 'fe_eg_match',
				class: 'regexp',
				// style: 'font-family:monospace',
				spellcheck: 'false',
				value: (group.hostname_match == '(?!)') ? "" : group.hostname_match
			})
		});
		
		// max jobs per server
		html += this.getFormRow({
			id: 'd_eg_max_jobs_per_server',
			content: this.getFormText({
				id: 'fe_eg_max_jobs_per_server',
				type: 'number',
				min: '0',
				step: '1',
				value: group.max_jobs_per_server || '0'
			})
		});
		
		// actions
		// (requires this.actions to be populated)
		html += this.getFormRow({
			id: 'd_eg_alert_actions',
			content: '<div id="d_eg_jobact_table">' + this.getJobActionTable() + '</div>'
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_eg_notes',
			content: this.getFormTextarea({
				id: 'fe_eg_notes',
				rows: 5,
				value: group.notes
			})
		});
		
		return html;
	}
	
	get_group_form_json() {
		// get api key elements from form, used for new or edit
		var group = this.group;
		
		group.title = $('#fe_eg_title').val().trim();
		group.icon = $('#fe_eg_icon').val();
		group.hostname_match = $('#fe_eg_match').val();
		group.max_jobs_per_server = Number( $('#fe_eg_max_jobs_per_server').val() );
		group.notes = $('#fe_eg_notes').val();
		
		if (!group.title.length) {
			return app.badField('#fe_eg_title');
		}
		if (!group.hostname_match) {
			// default to never-match regexp
			group.hostname_match = '(?!)';
		}
		
		// test regexp, as it was entered by a user
		try { new RegExp(group.hostname_match); }
		catch(err) {
			return app.badField('fe_eg_match', null, { error: encode_entities(String(err)) });
		}
		
		return group;
	}
	
	editJobAction(idx) {
		// show dialog to select alert actions for group (overrides base one in PageUtils)
		// action: { condition, type, email?, url? }
		var self = this;
		var action = (idx > -1) ? this.actions[idx] : { condition: 'alert_new', type: 'email', email: '', enabled: true };
		var title = (idx > -1) ? 'edit_alert_action' : 'new_alert_action';
		var btn = (idx > -1) ? ['check-circle', config.ui.buttons.accept] : ['plus-circle', config.ui.buttons.add_action];
		
		this.showEditJobActionDialog({
			action: action,
			title: title,
			btn: btn,
			show_condition: true,
			conditions: config.ui.menus.alert_action_condition_menu,
			alert: true,
			
			action_type_filter: function(item) { 
				// filter out unsupported actions for alerts
				return !item.id.match(/^(disable|delete|store|fetch|suspend|tag|label)$/); 
			},
			
			callback: function(action) {
				// see if we need to add or replace
				if (idx == -1) {
					self.actions.push(action);
				}
				else self.actions[idx] = action;
				
				// keep list sorted by condition reverse (so alert_new comes first)
				sort_by(self.actions, 'condition', { dir: -1 });
				
				// self.dirty = true;
				self.renderJobActionEditor();
				self.triggerEditChange();
			}
		});
	}
	
	// 
	// View Page
	// 
	
	gosub_view(args) {
		// page activation
		var self = this;
		if (!this.requireLogin(args)) return true;
		
		if (!args) args = {};
		this.args = args;
		
		var group = this.group = find_object( app.groups, { id: args.id } );
		if (!group) {
			this.doFullPageError( substitute(config.ui.errors.group_not_found, { id: encode_entities(args.id) }) );
			return true;
		}
		
		app.showSidebar(true);
		app.setWindowTitle( substitute(config.ui.titles.view_group, { title: group.title }) );
		
		app.setHeaderNav([
			'group_list',
			{ icon: group.icon || 'server-network', title: encode_entities(group.title) }
		]);
		
		this.charts = {};
		this.snapshots = {};
		this.servers = [];
		
		// give hint for behavior in components (like the server table)
		this.groupMode = 'live';
		
		// grab initial server list -- this may change later
		this.setupServers();
		
		var nice_match = '';
		if (group.hostname_match == '(?!)') nice_match = config.ui.labels.no_hostname_match;
		else nice_match = '<span class="regexp">/' + group.hostname_match + '/</span>';
		
		var html = '';
		
		html += '<div class="box" style="border:none;">';
			html += '<div class="box_title">';
				html += `<div class="box_title_left">${config.ui.titles.live_view}</div>`;
				html += `<div class="box_title_left"><div class="button secondary mobile_collapse" onClick="$P().chooseHistoricalView(true)"><i class="mdi mdi-calendar-cursor">&nbsp;</i><span>${config.ui.buttons.change}</span></div></div>`;
				
				if (app.hasPrivilege('edit_groups')) {
					html += `<div class="box_title_right"><div class="button default mobile_collapse" onClick="$P().goEditGroup()"><i class="mdi mdi-file-edit-outline">&nbsp;</i><span>${config.ui.buttons.edit_group}</span></div></div>`;
				}
				if (app.hasPrivilege('create_snapshots')) {
					html += `<div class="box_title_right"><div class="button mobile_collapse sm_hide" onClick="$P().createSnapshot()"><i class="mdi mdi-monitor-eye">&nbsp;</i><span>${config.ui.buttons.snapshot}</span></div></div>`;
					html += '<div class="box_title_right" id="d_vg_watch_btn">' + this.getWatchButton() + '</div>';
				}
			html += '</div>';
		html += '</div>';
		
		html += '<div class="box">';
			html += '<div class="box_title">';
				html += config.ui.titles.group_summary;
				
				if (app.hasPrivilege('delete_groups')) {
					html += `<div class="button icon right danger" title="${encode_attrib_entities(config.ui.tooltips.delete_group)}" onClick="$P().show_delete_group_dialog()"><i class="mdi mdi-trash-can-outline"></i></div>`;
				}
				
				html += `<div class="button icon right secondary" id="btn_grp_popup_history" title="${encode_attrib_entities(config.ui.tooltips.group_history)}" onClick="$P().popupGroupHistory()"><i class="mdi mdi-history"></i></div>`;
				
				if (app.hasPrivilege('create_events') && app.hasPrivilege('delete_events') && app.hasPrivilege('run_jobs')) {
					html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.quick_run)}" onClick="$P().quickRun()"><i class="mdi mdi-run-fast"></i></div>`;
				}
				
				if (app.hasPrivilege('add_servers')) {
					html += `<div class="button icon right" title="${encode_attrib_entities(config.ui.tooltips.add_server)}" onClick="$P().addServerToGroup()"><i class="mdi mdi-server-plus-outline"></i></div>`;
				}
				
				html += '<div class="clear"></div>';
			html += '</div>'; // title
			
			html += '<div class="box_content table">';
				html += '<div class="summary_grid">';
				
					// row 1
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.group_id}</div>`;
						html += '<div class="info_value monospace">' +this.getNiceCopyableID(group.id) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.group_title}</div>`;
						html += '<div class="info_value">' + this.getNiceGroup(group) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.created}</div>`;
						html += '<div class="info_value">' + this.getRelativeDateTime(group.created) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.modified}</div>`;
						html += '<div class="info_value">' + this.getRelativeDateTime(group.modified) + '</div>';
					html += '</div>';
					
					// row 2
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.hostname_match}</div>`;
						html += '<div class="info_value regexp">' + nice_match + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.servers}</div>`;
						html += '<div class="info_value" id="d_vg_stat_servers">' + commify(this.servers.length) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.alert_actions}</div>`;
						html += '<div class="info_value">' + commify(group.alert_actions.length) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.author}</div>`;
						html += '<div class="info_value">' + this.getNiceUser(group.username) + '</div>';
					html += '</div>';
					
					// row 3
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.architectures}</div>`;
						html += '<div class="info_value" id="d_vg_stat_arches">' + this.getNiceArches(this.servers) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.operating_systems}</div>`;
						html += '<div class="info_value" id="d_vg_stat_oses">' + this.getNiceOSes(this.servers) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.cpu_types}</div>`;
						html += '<div class="info_value" id="d_vg_stat_cputypes">' + this.getNiceCPUTypes(this.servers) + '</div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.virtualization}</div>`;
						html += '<div class="info_value" id="d_vg_stat_virts">' + this.getNiceVirts(this.servers) + '</div>';
					html += '</div>';
					
					// row 4
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.alerts_today}</div>`;
						html += '<div class="info_value" id="d_vg_stat_at"></div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.jobs_today}</div>`;
						html += '<div class="info_value" id="d_vg_stat_jct"></div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.jobs_failed_today}</div>`;
						html += '<div class="info_value" id="d_vg_stat_jft"></div>';
					html += '</div>';
					
					html += '<div>';
						html += `<div class="info_label">${config.ui.labels.job_success_rate}</div>`;
						html += '<div class="info_value" id="d_vg_stat_jsr"></div>';
					html += '</div>';
					
				html += '</div>'; // summary grid
			html += '</div>'; // box content
		html += '</div>'; // box
		
		// server table
		html += '<div id="d_vg_servers"></div>';
		
		// alerts
		html += '<div class="box" id="d_vg_alerts" style="display:none">';
			html += '<div class="box_title">';
				html += `${config.ui.titles.group_alerts} <span class="s_grp_filtered"></span>`;
				// html += '<div class="button right secondary" onClick="$P().goAlertHistory()"><i class="mdi mdi-magnify">&nbsp;</i>Alert History...</div>';
				html += '<div class="clear"></div>';
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// jobs
		html += '<div class="box" id="d_vg_jobs" style="">';
			html += '<div class="box_title">';
				html += `${config.ui.titles.group_jobs} <span class="s_grp_filtered"></span>`;
				// html += '<div class="button right secondary" onClick="$P().goJobHistory()"><i class="mdi mdi-magnify">&nbsp;</i>Job History...</div>';
				html += '<div class="clear"></div>';
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// quickmon charts
		html += '<div class="box charts" id="d_vg_quickmon" style="display:none">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(config.ui.labels.filter)}" value="" onInput="$P().applyQuickMonitorFilter(this)"></div>`;
				html += this.getChartSizeSelector('chart_size_quick');
				html += `${config.ui.titles.quick_look_minute} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// mem details
		html += '<div class="box" id="d_vg_mem">';
			html += '<div class="box_title">';
				html += this.getCPUMemMergeSelector('mem');
				html += `${config.ui.titles.group_memory_details} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getGroupMemDetails();
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// cpu details
		html += '<div class="box" id="d_vg_cpus">';
			html += '<div class="box_title">';
				html += this.getCPUMemMergeSelector('cpu');
				html += `${config.ui.titles.group_cpu_details} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += this.getGroupCPUDetails();
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// monitors
		html += '<div class="box charts" id="d_vg_monitors">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(config.ui.labels.filter)}" value="" onInput="$P().applyMonitorFilter(this)"></div>`;
				html += this.getChartSizeSelector();
				html += `${config.ui.titles.group_monitors_last_hour} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// containers
		html += '<div class="box" id="d_vg_conts" style="display:none">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(config.ui.labels.filter)}" value="" data-id="t_grp_conts" onInput="$P().applyTableFilter(this)"></div>`;
				html += `${config.ui.titles.group_containers} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// processes
		html += '<div class="box" id="d_vg_procs">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(config.ui.labels.filter)}" value="" data-id="t_grp_procs" onInput="$P().applyTableFilter(this)"></div>`;
				html += `${config.ui.titles.group_processes} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// connections
		html += '<div class="box" id="d_vg_conns">';
			html += '<div class="box_title">';
				html += `<div class="box_title_widget" style="overflow:visible; margin-left:0;"><i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i><input type="text" placeholder="${encode_attrib_entities(config.ui.labels.filter)}" value="" data-id="t_grp_conns" onInput="$P().applyTableFilter(this)"></div>`;
				html += `${config.ui.titles.group_connections} <span class="s_grp_filtered"></span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// upcoming jobs
		html += '<div class="box" id="d_upcoming_jobs">';
			html += '<div class="box_title">';
				html += config.ui.titles.upcoming_group_jobs;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		// alert day graph
		html += '<div class="box" id="d_alert_day_graph" style="display:none">';
			html += '<div class="box_title">';
				html += `<span>${config.ui.titles.alert_history_day_graph}</span>`;
			html += '</div>';
			html += '<div class="box_content table">';
				html += '<div class="loading_container"><div class="loading"></div></div>';
			html += '</div>'; // box_content
		html += '</div>'; // box
		
		this.div.html(html).buttonize();
		
		SingleSelect.init( this.div.find('select.sel_chart_size, select.sel_cpu_mem_merge') );
		
		this.updateGroupStats();
		this.updateGroupServerTable(); // this populates visibleServerIDs, mind
		
		this.setupQuickMonitors();
		this.setupMonitors();
		
		this.setupUpcomingJobs();
		this.setupAlertHistoryDayGraph();
		
		var animate_max_servers = config.animate_max_servers || 100;
		if (!app.reducedMotion() && this.quickmonEnabled && (this.servers.length <= animate_max_servers)) this.animate();
		
		return true;
	}
	
	quickRun() {
		// show dialog to run a quick multiplex workflow across entire group
		var self = this;
		var btn = ['run-fast', config.ui.buttons.run_now];
		
		app.clearError();
		
		// privilege check
		if (!app.requirePrivilege('create_events')) return;
		if (!app.requirePrivilege('delete_events')) return;
		if (!app.requirePrivilege('run_jobs')) return;
		
		// make sure group has online servers
		if (!find_objects(this.servers, { offline: false }).length) {
			return app.doError('quick_run_no_servers');
		}
		
		// find default category
		if (!app.categories.length) return app.doError('quick_run_no_categories');
		var cat_def = find_object( app.categories, { id: 'general' } ) || app.categories[0];
		
		// find default event plugin
		var event_plugins = app.plugins.filter( function(plugin) { return plugin.type == 'event'; } );
		if (!event_plugins.length) return app.doError('quick_run_no_plugins');
		var plug_def = find_object( event_plugins, { id: 'shellplug' } ) || event_plugins[0];
		
		// start creating event
		var event = deep_copy_object( app.config.new_event_template );
		delete event.plugin;
		event.targets = [];
		event.title = config.ui.titles.quick_run;
		event.type = 'workflow';
		event.icon = 'run-fast';
		
		// self-delete action
		event.actions.push( { type: "delete", enabled: true, condition: "complete" } );
		
		// new bubble prop
		if (!('bubble' in event)) event.bubble = 'leaf';
		
		var trigger_node_id = gen_workflow_id('n');
		var multiplex_node_id = gen_workflow_id('n');
		var job_node_id = gen_workflow_id('n');
		var job_limit_node_id = gen_workflow_id('n');
		var job_queue_node_id = gen_workflow_id('n');
		
		event.triggers = [{
			"enabled": true,
			"type": "manual",
			"id": trigger_node_id
		}];
		
		var workflow = event.workflow = {
			"nodes": [
				{
					"id": trigger_node_id,
					"type": "trigger",
					"x": -35,
					"y": 344
				},
				{
					"id": job_node_id,
					"type": "job",
					"data": {
						"params": {},
						"targets": [ this.group.id ],
						"algo": "random",
						"label": config.ui.labels.quick_job,
						"category": "",
						"plugin": "",
						"icon": ""
					},
					"x": 327,
					"y": 233
				},
				{
					"id": multiplex_node_id,
					"type": "controller",
					"data": {
						"controller": "multiplex",
						"stagger": 0,
						"continue": 100
					},
					"x": 114,
					"y": 343
				},
				{
					"id": job_limit_node_id,
					"type": "limit",
					"data": {
						"type": "job",
						"enabled": true,
						"amount": 1,
						"weight": 1,
						"rate": 0,
						"window": 1
					},
					"x": 367,
					"y": 569
				},
				{
					"id": job_queue_node_id,
					"type": "limit",
					"data": {
						"type": "queue",
						"enabled": true,
						"amount": 9999
					},
					"x": 493,
					"y": 568
				}
			],
			"connections": [
				{
					"id": gen_workflow_id('c'),
					"source": trigger_node_id,
					"dest": multiplex_node_id
				},
				{
					"id": gen_workflow_id('c'),
					"source": multiplex_node_id,
					"dest": job_node_id
				},
				{
					"id": gen_workflow_id('c'),
					"source": job_node_id,
					"dest": job_limit_node_id
				},
				{
					"id": gen_workflow_id('c'),
					"source": job_node_id,
					"dest": job_queue_node_id
				}
			]
		};
		
		var job_node = find_object( workflow.nodes, { id: job_node_id } );
		var job_limit_node = find_object( workflow.nodes, { id: job_limit_node_id } );
		
		var html = '';
		html += `<div class="dialog_intro">${config.ui.intros.quick_multiplex_run}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// category
		html += this.getFormRow({
			id: 'd_gvd_cat',
			content: this.getFormMenuSingle({
				id: 'fe_gvd_cat',
				options: this.getCategoriesForMenu(),
				value: cat_def.id || '',
				default_icon: 'folder-open-outline',
				// 'data-shrinkwrap': 1
			})
		});
		
		// tags
		html += this.getFormRow({
			id: 'd_gvd_tags',
			content: this.getFormMenuMulti({
				id: 'fe_gvd_tags',
				options: app.tags,
				values: event.tags || [],
				default_icon: 'tag-outline',
				// 'data-shrinkwrap': 1
			})
		});
		
		// plugin
		html += this.getFormRow({
			id: 'd_gvd_plugin',
			content: this.getFormMenuSingle({
				id: 'fe_gvd_plugin',
				options: event_plugins,
				value: plug_def.id || '',
				default_icon: 'power-plug-outline'
				// 'data-shrinkwrap': 1
			})
		});
		
		// params
		html += this.getFormRow({
			id: 'd_gvd_user_params',
			content: '<div id="d_wfdj_param_editor" class="plugin_param_editor_cont"></div>'
		});
		
		// files
		html += this.getFormRow({
			id: 'd_gvd_files',
			content: this.getDialogFileUploader()
		});
		
		// concurrency
		html += this.getFormRow({
			id: 'd_gvd_concurrency',
			content: this.getFormText({
				id: 'fe_gvd_concurrency',
				type: 'number',
				spellcheck: 'false',
				maxlength: 5,
				min: 1,
				value: 1
			})
		});
		
		// first_abort
		html += this.getFormRow({
			id: 'd_gvd_first_abort',
			content: this.getFormCheckbox({
				id: 'fe_gvd_first_abort',
				checked: false
			})
		});
		
		html += '</div>';
		
		Dialog.confirm( 'quick_multiplex_run', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			// gather results from dialog form
			event.category = job_node.data.category = $('#fe_gvd_cat').val();
			event.tags = $('#fe_gvd_tags').val();
			event.opts = $('#fe_gvd_first_abort').is(':checked') ? ['first_abort'] : [];
			
			job_node.data.plugin = $('#fe_gvd_plugin').val();
			job_limit_node.data.amount = Math.max( 1, parseInt( $('#fe_gvd_concurrency').val() ) || 1 );
			
			job_node.data.params = self.getPluginParamValues( job_node.data.plugin );
			if (!job_node.data.params) return; // invalid
			
			var job = deep_copy_object(event);
			job.label = config.ui.titles.quick_run;
			job.icon = 'run-fast';
			
			// add files if user uploaded
			if (self.dialogFiles && self.dialogFiles.length) {
				if (!job.input) job.input = {};
				job.input.files = self.dialogFiles;
				delete self.dialogFiles; // destructive
			}
			
			Dialog.hide();
			Dialog.showProgress( 1.0, 'prepare_quick_run' );
			
			app.api.post( 'app/create_event', event, function(resp) {
				// now run the job
				var event_id = job.id = resp.event.id;
				
				app.api.post( 'app/run_event', job, function(resp) {
					// jump immediately to live details page
					Dialog.hideProgress();
					Nav.go('Job?id=' + resp.id);
				}, 
				function(err) {
					Dialog.hideProgress();
					app.doError('api_error', { err: { description: encode_entities(err.description) } });
					app.api.post( 'app/delete_event', { id: event_id }, function(resp) {} );
				}); // run_event error
			},
			function(err) {
				app.doError('api_error', { err: { description: encode_entities(err.description) } });
			} ); // create_event error
		}); // Dialog.confirm
		
		Dialog.onDragDrop = function(files) {
			// files dropped on dialog
			ZeroUpload.upload( files, {}, app.csrf_token ? { csrf_token: app.csrf_token } : {} );
		};
		
		Dialog.onHide = function() {
			// cleanup
			// FUTURE: If self.dialogFiles still exists here, delete in background (user canceled job)
			delete self.dialogFiles;
		};
		
		MultiSelect.init( $('#fe_gvd_tags') );
		SingleSelect.init( $('#fe_gvd_cat, #fe_gvd_plugin') );
		
		// handle plugin change
		var initial_plugin_id = $('#fe_gvd_plugin').val();
		var old_plugin_id = '';
		var plugin_param_cache = {};
		plugin_param_cache[ initial_plugin_id ] = job_node.data.params || {};
		
		var do_change_plugin = function() {
			// refresh plugin param editor
			if (old_plugin_id) {
				var old_params = self.getPluginParamValues( old_plugin_id, true );
				if (old_params) plugin_param_cache[old_plugin_id] = old_params;
			}
			
			var plugin_id = $('#fe_gvd_plugin').val();
			var new_params = plugin_param_cache[plugin_id] || {};
			
			$('#d_wfdj_param_editor').html( self.getPluginParamEditor( plugin_id, new_params, true ) ).buttonize();
			Dialog.autoResize();
			
			old_plugin_id = plugin_id;
		} // do_change_plugin
		
		$('#fe_gvd_plugin').on('change', do_change_plugin);
		do_change_plugin();
	}
	
	popupGroupHistory() {
		// show quick menu for group history jump
		var self = this;
		var items = config.ui.menus.popup_group_history.filter( function(item) {
			return (item.id != 'goGroupHistory') || app.isAdmin();
		} );
		
		SingleSelect.popupQuickMenu({
			elem: '#btn_grp_popup_history',
			title: config.ui.menu_bits.jump_to,
			items: items,
			value: '',
			nocheck: true,
			
			callback: function(value) {
				self[value]();
			} // callback
			
		}); // popupQuickMenu
	}
	
	setupUpcomingJobs() {
		// start prediction engine, will render when complete
		var self = this;
		
		this.getUpcomingJobs( app.events.filter( function(event) {
			return (event.targets || []).includes( self.group.id );
		} ) );
	}
	
	addServerToGroup() {
		// add server to this group
		this.showAddServerDialog([ this.group.id ]);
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
	
	setupQuickMonitors() {
		// render empty quickmon charts, then request full data
		var self = this;
		var group = this.group;
		var html = '';
		html += '<div class="chart_grid_horiz ' + (app.getPref('chart_size_quick') || 'medium') + '">';
		
		this.quickmonEnabled = true;
		
		// see if any of our servers support quickmon 
		// JH: disabling this because it breaks the flow when you arrive at a group with no servers, then one comes online)
		// this.quickmonEnabled = false;
		// this.servers.forEach( function(server) {
		// 	if (server.info.quickmon) self.quickmonEnabled = true;
		// } );
		// if (!this.quickmonEnabled) return;
		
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
			self.setupCustomHeadroom(def.id);
		});
		
		// request all data from servers
		app.api.get( 'app/get_quickmon_data', { group: this.group.id }, function(resp) {
			if (!self.active || !self.charts) return; // sanity
			
			for (var server_id in resp.servers) {
				var rows = resp.servers[server_id] || [];
				var server = find_object( self.servers, { id: server_id } );
				if (!server) continue;
				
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
			} // foreach server
			
			self.quickReady = true;
		}); // api.get
		
		// prepopulate filter if saved
		if (this.quickMonitorFilter) {
			var $elem = this.div.find('#d_vg_quickmon .box_title_widget input[type="text"]');
			$elem.val( this.quickMonitorFilter );
			this.applyQuickMonitorFilter( $elem.get(0) );
		}
	}
	
	animate() {
		// animate quickmon charts
		var self = this;
		if (!this.active) return; // auto-shutdown on page deactivate
		if (!this.charts || (this.args.sub != 'view')) return; // sanity check
		
		// determine if we have any online servers that are not hidden
		var chart = this.charts[ config.quick_monitors[0].id ];
		var num_live_servers = 0;
		
		for (var idx = 0, len = chart.layers.length; idx < len; idx++) {
			if (!chart.layers[idx].hidden) num_live_servers++;
		}
		
		if (num_live_servers) {
			var now = app.getApproxServerTime();
			
			config.quick_monitors.forEach( function(def, idx) {
				var chart = self.charts[def.id];
				chart.zoom = { xMin: now - 60, xMax: now };
				chart.dirty = true;
			});
			
			ChartManager.check();
		}
		else {
			config.quick_monitors.forEach( function(def, idx) {
				var chart = self.charts[def.id];
				delete chart.zoom;
				chart.dirty = true;
			});
		}
		
		requestAnimationFrame( this.animate.bind(this) );
	}
	
	appendSampleToQuickChart(data) {
		// append sample to chart (real-time from server)
		// { id, row }
		var self = this;
		if (!this.quickReady || !this.charts) return; // prevent race condition
		
		// locate matching server
		var server = find_object( this.servers, { id: data.id } );
		if (!server) return;
		
		// save copy in server object for dash donuts
		server.quick = data;
		
		// update all quick monitors
		config.quick_monitors.forEach( function(def) {
			var chart = self.charts[def.id];
			if (!chart) return;
			
			var layer_idx = find_object_idx( chart.layers, { id: data.id } );
			
			if (layer_idx > -1) {
				chart.addLayerSample(layer_idx, { x: data.row.date, y: data.row[def.id] || 0 }, 62 );
			}
			else {
				// add new layer (new server just added)
				chart.addLayer({
					id: server.id,
					title: self.getNiceServerText(server),
					data: self.getQuickMonChartData([ data.row ], def.id),
					color: server.color,
					hidden: !self.visibleServerIDs[ server.id ]
				});
				
				// recolor all layers, as the new one may have changed the sort
				chart.layers.forEach( function(layer, idx) {
					var server = find_object( self.servers, { id: layer.id } );
					if (server) layer.color = server.color;
				} );
			}
			
			chart.dirty = true;
		}); // foreach monitor
	}
	
	setupMonitors() {
		// setup custom monitors (updated every minute)
		var self = this;
		var group = this.group;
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
		var min_epoch = app.epoch - 3600;
		var handleError = function() { self.serverRequestsInFlight--; self.manageServerRequests(); };
		
		if (!this.active || !this.serverQueue || !this.serverQueue.length) return;
		if (this.serverRequestsInFlight >= this.serverRequestsMax) return;
		
		var server = this.serverQueue.shift();
		this.serverRequestsInFlight++;
		
		// request last hour from server
		app.api.get( 'app/get_latest_monitor_data', { server: server.id, sys: 'hourly', limit: 60 }, function(resp) {
			if (!self.active || !self.charts) return; // sanity
			self.serverRequestsInFlight--; 
			
			// save snapshot in server object
			server.snapshot = resp.data;
			
			// if no quickmon, set server.quick here based on snapshot, for donuts
			if (!server.info.quickmon) {
				server.quick = {
					data: {
						cpu: server.snapshot.data.cpu,
						mem: server.snapshot.data.memory
					}
				};
			}
			
			// prune all data older than 1 hour
			resp.rows = resp.rows.filter( function(row) { return row.date >= min_epoch; } );
			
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
			}); // foreach mon
			
			// call debounced update on process and connection tables
			self.renderContainerTableDebounce();
			self.renderProcessTableDebounce();
			self.renderConnectionTableDebounce();
			
			// execute another request if more are pending
			requestAnimationFrame( self.manageServerRequests.bind(self) );
			
		}, handleError); // api.get
	}
	
	renderActiveAlerts() {
		// render details on all active alerts
		var self = this;
		
		var rows = Object.values(app.activeAlerts).filter( function(item) { 
			if (!item.server) return false;
			if (!self.visibleServerIDs[ item.server ]) return false;
			
			var server = app.servers[ item.server ];
			if (!server || !server.groups) return false;
			
			return server.groups.includes( self.group.id );
		} );
		
		if (!rows.length) {
			$('#d_vg_alerts').hide();
			return;
		}
		
		var html = '';
		
		var grid_args = {
			id: 't_vg_alerts',
			rows: rows,
			class: 'data_grid alert_grid'
		};
		
		html += this.getBasicGrid( grid_args, function(item, idx) {
			return [
				'<b>' + self.getNiceAlertID(item, true) + '</b>',
				self.getNiceAlert(item.alert, false),
				item.message,
				self.getNiceServer(item.server, false),
				self.getNiceAlertStatus(item),
				self.getRelativeDateTime(item.date),
				self.getNiceAlertElapsedTime(item, true, true)
			];
		}); // grid
		
		$('#d_vg_alerts > div.box_content').html( html );
		$('#d_vg_alerts').show();
	}
	
	renderActiveJobs() {
		// show all active jobs for group
		var self = this;
		var html = '';
		
		var rows = Object.values(app.activeJobs).filter( function(item) { 
			if (!item.server) return false;
			if (!self.visibleServerIDs[ item.server ]) return false;
			
			var server = app.servers[ item.server ];
			if (!server || !server.groups) return false;
			
			return server.groups.includes( self.group.id );
		} )
		.sort( function(a, b) {
			return (a.started < b.started) ? 1 : -1;
		} );
		
		if (!this.activeOffset) this.activeOffset = 0;
		
		var resp = {
			rows: rows.slice( this.activeOffset, this.activeOffset + config.alt_items_per_page ),
			list: { length: rows.length }
		};
		
		var grid_args = {
			id: 't_vg_jobs',
			resp: resp,
			offset: this.activeOffset,
			limit: config.alt_items_per_page,
			class: 'data_grid dash_active_grid',
			pagination_link: '$P().jobActiveNav'
		};
		
		html += this.getPaginatedGrid( grid_args, function(job, idx) {
			var tds = [
				'<b>' + self.getNiceJob(job, true) + '</b>',
				self.getNiceJobEvent(job, true),
				self.getNiceCategory(job.category, true),
				// self.getNiceJobSource(job),
				// self.getShortDateTime( job.started ),
				'<div id="d_vg_jt_server_' + job.id + '">' + self.getNiceServer(job.server, true) + '</div>',
				'<div id="d_vg_jt_state_' + job.id + '">' + self.getNiceJobState(job) + '</div>',
				'<div id="d_vg_jt_elapsed_' + job.id + '">' + self.getNiceJobElapsedTime(job, true, false) + '</div>',
				'<div id="d_vg_jt_progress_' + job.id + '">' + self.getNiceJobProgressBar(job) + '</div>',
				'<div id="d_vg_jt_remaining_' + job.id + '">' + self.getNiceJobRemainingTime(job, true, true) + '</div>',
				
				`<button class="link danger" onClick="$P().doAbortJob('${job.id}')"><b>${config.ui.links.abort_job}</b></button>`
			];
			
			if (job.suspended) tds.className = 'suspended';
			else if (job.category) {
				var category = find_object( app.categories, { id: job.category } );
				if (category && category.color) tds.className = 'clr_' + category.color;
			}
			
			return tds;
		} );
		
		this.div.find('#d_vg_jobs > .box_content').removeClass('loading').html(html);
	}
	
	jobActiveNav(offset) {
		// user clicked on active job pagination nav
		this.activeOffset = offset;
		this.div.find('#d_vg_jobs > .box_content').addClass('loading');
		this.renderActiveJobs();
	}
	
	getWatchButton() {
		// get dynamic watch button html based on current group watch status
		var group = this.group;
		var icon = 'bullseye';
		var label = config.ui.buttons.watch;
		var extra_classes = '';
		
		if (app.state && app.state.watches && app.state.watches.groups && app.state.watches.groups[group.id] && (app.state.watches.groups[group.id] > app.epoch)) {
			// currently watching this group
			icon = 'bullseye-arrow';
			label = config.ui.buttons.watching;
			extra_classes = 'marquee';
		}
		
		return `<div class="button secondary mobile_collapse sm_hide ${extra_classes}" onClick="$P().openWatchDialog()"><i class="mdi mdi-${icon}">&nbsp;</i><span>${label}</span></div>`;
	}
	
	updateWatchButton() {
		// update dynamic watch button based on current state
		if (!app.hasPrivilege('create_snapshots')) return;
		this.div.find('#d_vg_watch_btn').html( this.getWatchButton() ).buttonize();
	}
	
	renderGroupFilteredSections() {
		// render all sections that are affected by visibleServerIDs
		this.renderActiveJobs();
		this.renderActiveAlerts();
		this.renderGroupContainerTable();
		this.renderGroupProcessTable();
		this.renderGroupConnectionTable();
	}
	
	appendSampleToChart(id, server, snapshot) {
		// append sample to chart (every server every minute)
		var self = this;
		var flagged_monitors = {};
		
		// check for alert overlays
		if (snapshot.new_alerts) {
			for (var alert_id in snapshot.new_alerts) {
				var alert_def = find_object( app.alerts, { id: alert_id } );
				if (alert_def && alert_def.monitor_id) flagged_monitors[alert_def.monitor_id] = true;
			}
		}
		
		this.monitors.forEach( function(def) {
			var chart = self.charts[def.id];
			var layer_idx = find_object_idx( chart.layers, { id: id } );
			if (layer_idx == -1) return; // server not in chart
			
			// normalize x to the minute (for showDataGaps to work correctly)
			var x = Math.floor( snapshot.date / 60 ) * 60;
			
			// grab delta if applicable, or abs value for std monitors
			// var y = def.delta ? snapshot.data.deltas[def.id] : snapshot.data.monitors[def.id];
			var y = snapshot.data.monitors[def.id];
			
			var item = { x: x, y: y || 0 };
			
			// check for flag (label)
			if (flagged_monitors[def.id]) item.label = { "text": config.ui.labels.alert, "color": "red", "tooltip": true };
			
			chart.addLayerSample(layer_idx, item, 60);
		}); // foreach monitor
	}
	
	updateSnapshotData(pdata) {
		// new snapshot from server (every minute), update graphs and tables
		var { id, snapshot } = pdata;
		var server = find_object( this.servers, { id: id } );
		if (!server) return; // sanity check
		
		server.snapshot = snapshot;
		
		// if no quickmon, set server.quick here based on snapshot, for donuts
		if (!server.info.quickmon) {
			server.quick = {
				data: {
					cpu: snapshot.data.cpu,
					mem: snapshot.data.memory
				}
			};
		}
		
		// uptime
		var now = app.epoch;
		var nice_uptime = (!server.offline && server.info.booted) ? this.getNiceUptime( now - server.info.booted ) : config.ui.labels.not_available;
		this.div.find('#d_vg_server_uptime_' + id).html( nice_uptime );
		
		// update pixl-charts
		this.appendSampleToChart(id, server, snapshot);
		
		// update process and connection tables debounced
		this.renderContainerTableDebounce();
		this.renderProcessTableDebounce();
		this.renderConnectionTableDebounce();
		
		// update watch button
		this.updateWatchButton();
	}
	
	updateChartLayers() {
		// update chart layers after server/group change
		var self = this;
		
		// update layer title, opacity, color, and remove servers that left the group
		this.monitors.forEach( function(def, idx) {
			var chart = self.charts[def.id];
			var need_delete = false;
			
			chart.layers.forEach( function(layer) {
				var server = find_object( self.servers, { id: layer.id } );
				if (!server) { layer._delete = true; need_delete = true; return; }
				
				layer.title = self.getNiceServerText(server);
				layer.color = server.color;
				layer.opacity = server.offline ? 0.5 : 1.0;
			}); // foreach layer
			
			if (need_delete) {
				chart.layers = chart.layers.filter( function(layer) { return !layer._delete; } );
			}
			
			chart.dirty = true;
		}); // foreach mon
		
		// for quickmon, immediately delete layers for servers that went offline or left the group
		if (this.quickmonEnabled) config.quick_monitors.forEach( function(def, idx) {
			var chart = self.charts[ def.id ];
			var need_delete = false;
			
			chart.layers.forEach( function(layer) {
				var server = find_object( self.servers, { id: layer.id } );
				if (!server || server.offline) { layer._delete = true; need_delete = true; return; }
				
				layer.title = self.getNiceServerText(server);
				layer.color = server.color;
			}); // foreach layer
			
			if (need_delete) {
				chart.layers = chart.layers.filter( function(layer) { return !layer._delete; } );
			}
			
			chart.dirty = true;
		});
	}
	
	expireChartData() {
		// expire old chart data, called every minute
		var self = this;
		var now = app.epoch;
		var min_epoch = now - 3600;
		
		(this.monitors || []).forEach( function(def, idx) {
			var chart = self.charts[def.id];
			var need_delete = false;
			
			chart.layers.forEach( function(layer) {
				var server = find_object( self.servers, { id: layer.id } );
				if (!server) { layer._delete = true; need_delete = true; return; }
				
				layer.data = layer.data.filter( function(item) { return item.x >= min_epoch; } );
				// if (!layer.data.length && server.offline) { layer._delete = true; need_delete = true; }
				
			}); // foreach layer
			
			if (need_delete) {
				chart.layers = chart.layers.filter( function(layer) { return !layer._delete; } );
			}
			
			chart.dirty = true;
		}); // foreach mon
	}
	
	heavyStatusUpdateView() {
		// refresh some heavy things
		var self = this;
		if (!this.active) return;
		
		this.renderActiveJobs();
		
		// recompute upcoming jobs
		this.autoExpireUpcomingJobs();
		this.renderUpcomingJobs();
		
		this.servers.forEach( function(item, idx) {
			var nice_jobs = config.ui.labels.idle;
			var num_jobs = find_objects( app.activeJobs, { server: item.id } ).length;
			if (num_jobs > 0) nice_jobs = '<i class="mdi mdi-autorenew mdi-spin">&nbsp;</i><b>' + num_jobs + '</b>';
			
			self.div.find('#d_vg_server_jobs_' + item.id).html( nice_jobs );
		} );
	}
	
	handleStatusUpdateView(data) {
		// received status update from server, called every second
		var self = this;
		var div = this.div;
		var bar_width = this.bar_width || 100;
		
		this.updateDonutDashUnits();
		
		// only redraw status fields if jobs changed
		if (data.jobsChanged) {
			if (document.hidden) this.requestHeavyViewStatusUpdate = true;
			else this.heavyStatusUpdateViewDebounce();
		}
		else {
			// fast update without redrawing entire table
			var jobs = Object.values(app.activeJobs).filter( function(item) { 
				if (!item.server) return false;
				if (!self.visibleServerIDs[ item.server ]) return false;
				
				var server = app.servers[ item.server ];
				if (!server || !server.groups) return false;
				
				return server.groups.includes( self.group.id );
			} )
			
			jobs.forEach( function(job) {
				div.find('#d_vg_jt_state_' + job.id).html( self.getNiceJobState(job) );
				div.find('#d_vg_jt_server_' + job.id).html( self.getNiceServer(job.server, true) );
				div.find('#d_vg_jt_elapsed_' + job.id).html( self.getNiceJobElapsedTime(job, true, false) );
				div.find('#d_vg_jt_remaining_' + job.id).html( self.getNiceJobRemainingTime(job, true, true) );
				
				// update progress bar without redrawing it (so animation doesn't jitter)
				self.updateJobProgressBar(job, '#d_vg_jt_progress_' + job.id + ' > div.progress_bar_container');
			} ); // foreach job
		}
	}
	
	updateGroupStats() {
		// stats updated, redraw select grid elements, called every minute
		var group = this.group;
		var stats = app.stats.currentDay.groups[group.id] || {};
		
		// jobs completed today
		this.div.find('#d_vg_stat_jct').html( commify(stats.job_complete || 0) );
		
		// jobs failed today
		this.div.find('#d_vg_stat_jft').html( commify(stats.job_error || 0) );
		
		// job success rate
		this.div.find('#d_vg_stat_jsr').html( stats.job_complete ? pct( stats.job_success || 0, stats.job_complete || 1 ) : config.ui.labels.not_available );
		
		// alerts today
		this.div.find('#d_vg_stat_at').html( commify(stats.alert_new || 0) );
		
		// expire old chart samples for offline servers, delete layers if all samples gone
		this.expireChartData();
		
		// refresh upcoming
		if (this.upcomingJobs) {
			this.autoExpireUpcomingJobs();
			this.renderUpcomingJobs();
		}
	}
	
	setupServers() {
		// grab all servers for group, make copies so we can decorate them
		var self = this;
		var group = this.group;
		var servers = Object.values(app.servers).map( function(server) {
			return merge_objects(server, { offline: false });
		} );
		
		// merge in recently offline servers, but only if modified in the last 60 minutes
		for (var server_id in app.serverCache) {
			if (!app.servers[server_id] && (app.serverCache[server_id].modified > app.epoch - 3600)) {
				servers.push( merge_objects(app.serverCache[server_id], { offline: true }) );
			}
		}
		
		// filter by our group
		servers = servers.filter( function(server) {
			return server.groups.includes(group.id);
		} );
		
		// sort servers by label/hostname ascending
		servers.sort( function(a, b) {
			return (a.title || a.hostname).toLowerCase().localeCompare( (b.title || b.hostname).toLowerCase() );
		} );
		
		// assign colors
		servers.forEach( function(server, idx) {
			server.color = app.colors[ idx % app.colors.length ];
		} );
		
		// import pre-existing snapshot data, queue fetch if needed
		servers.forEach( function(server, idx) {
			var old_server = find_object( self.servers, { id: server.id } );
			
			if (old_server) {
				// found server, bring data over
				server.snapshot = old_server.snapshot;
				server.quick = old_server.quick;
			}
			else if (self.serverQueue) {
				// new server, fetch snapshot data in queue system
				self.serverQueue.push( server );
				self.manageServerRequests();
			}
		});
		
		this.servers = servers;
	}
	
	updateServers() {
		// called when servers or groups changed, AND every minute
		var self = this;
		
		// refresh server list
		this.setupServers();
		
		// update summary values
		this.div.find('#d_vg_stat_servers').html( commify(this.servers.length) );
		this.div.find('#d_vg_stat_arches').html( this.getNiceArches(this.servers) );
		this.div.find('#d_vg_stat_oses').html( this.getNiceOSes(this.servers) );
		this.div.find('#d_vg_stat_cputypes').html( this.getNiceCPUTypes(this.servers) );
		this.div.find('#d_vg_stat_virts').html( this.getNiceVirts(this.servers) );
		
		// redraw server table
		this.updateGroupServerTable();
		
		// update chart layers and delete old ones
		this.updateChartLayers();
	}
	
	openWatchDialog() {
		// show dialog for setting or removing group watch
		var self = this;
		var group = this.group;
		var btn = ['check-circle', config.ui.buttons.accept];
		var cur_value = 300;
		
		if (app.state && app.state.watches && app.state.watches.groups && app.state.watches.groups[group.id] && (app.state.watches.groups[group.id] > app.epoch)) {
			cur_value = Math.floor( app.state.watches.groups[group.id] - app.epoch );
			if (cur_value >= 86400) cur_value -= (cur_value % 86400);
			else if (cur_value >= 3600) cur_value -= (cur_value % 3600);
			else if (cur_value >= 60) cur_value -= (cur_value % 60);
			else cur_value = 60; // min of 1 minute for dialog
		}
		
		var html = '';
		html += `<div class="dialog_intro">${config.ui.intros.set_group_watch}</div>`;
		html += '<div class="dialog_box_content">';
		
		html += this.getFormRow({
			id: 'd_vgw_duration',
			content: this.getFormRelativeTime({
				id: 'fe_vgw_duration',
				value: cur_value
			})
		});
		
		html += '</div>';
		Dialog.confirm( 'set_group_watch', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var duration = parseInt( $('#fe_vgw_duration').val() );
			
			Dialog.showProgress( 1.0, duration ? 'set_watch' : 'remove_watch' );
			app.api.post( 'app/watch_group', { id: group.id, duration }, function(resp) {
				// update complete
				Dialog.hideProgress();
				app.showMessage('success', duration ? 'group_watch_set' : 'group_watch_removed');
			}); // api.post
		}); // Dialog.confirm
		
		RelativeTime.init( $('#fe_vgw_duration') );
		$('#fe_vgw_duration_val').focus();
	}
	
	createSnapshot() {
		// create snapshot for group
		app.clearError();
		Dialog.showProgress( 1.0, 'create_snapshot' );
		
		app.api.post( 'app/create_group_snapshot', { group: this.group.id }, function(resp) {
			Dialog.hideProgress();
			app.cacheBust = hires_time_now();
			var loc = 'Snapshots?sub=view&id=' + resp.id;
			app.showMessage('success', 'snapshot_created', 8, loc);
		} ); // api.post
	}
	
	goEditGroup() {
		// nav to edit page
		Nav.go( '#Groups?sub=edit&id=' + this.group.id );
	}
	
	goGroupHistory() {
		// nav to activity search
		Nav.go('#ActivityLog?action=groups&query=' + this.group.id);
	}
	
	goAlertHistory() {
		// nav to alert history for this group
		Nav.go('Alerts?group=' + this.group.id);
	}
	
	goJobHistory() {
		// nav to job history for this group
		Nav.go('Search?group=' + this.group.id);
	}
	
	onPageUpdate(pcmd, pdata) {
		// receive data packet for this page specifically (i.e. live graph append)
		if (!this.active || !this.charts) return;
		
		if (this.args.sub == 'view') {
			switch (pcmd) {
				case 'quickmon': this.appendSampleToQuickChart(pdata); break;
				case 'snapshot': this.updateSnapshotData(pdata); break;
			}
		}
	}
	
	onStatusUpdate(data) {
		// called every 1s from websocket
		switch (this.args.sub) {
			case 'view': this.handleStatusUpdateView(data); break;
		}
	}
	
	onDataUpdate(key, data) {
		// refresh list if groups were updated
		if ((key == 'groups') && (this.args.sub == 'list')) this.gosub_list(this.args);
		if ((key == 'servers') && (this.args.sub == 'list')) this.update_server_counts();
		
		if (this.args.sub == 'view') {
			if (key == 'servers') this.updateServers();
			else if (key == 'activeAlerts') this.updateGroupServerTable();
			else if (key == 'stats') this.updateGroupStats();
			else if (key == 'state') this.updateWatchButton();
			else if (key == 'events') this.setupUpcomingJobs();
		}
	}
	
	onVisibility(visible) {
		// page visibility changed
		if (visible && this.requestHeavyViewStatusUpdate) {
			this.heavyStatusUpdateView();
			delete this.requestHeavyViewStatusUpdate;
		}
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		delete this.visibleServerIDs;
		delete this.serverQueue;
		delete this.monitors;
		delete this.activeOffset;
		delete this.serverRequestsInFlight;
		delete this.serverRequestsMax;
		delete this.donutDashUnits;
		delete this.detailAnimation;
		delete this.chartZoom;
		delete this.upcomingJobs;
		delete this.upcomingOffset;
		delete this.quickReady;
		delete this.quickmonEnabled;
		delete this.tables;
		delete this.actions;
		delete this.requestHeavyViewStatusUpdate;
		
		// destroy charts if applicable (view page)
		if (this.charts) {
			for (var key in this.charts) {
				this.charts[key].destroy();
			}
			delete this.charts;
		}
		
		this.cleanupRevHistory();
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		
		return true;
	}
	
};
