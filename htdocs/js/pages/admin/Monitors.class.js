// Admin Page -- Monitors Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Monitors = class Monitors extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'em';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('create_monitors', 'edit_monitors', 'delete_monitors')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show monitor list
		app.setWindowTitle('monitor_list');
		app.setHeaderTitle('monitor_list');
		
		// this.loading();
		// app.api.post( 'app/get_monitors', copy_object(args), this.receive_monitors.bind(this) );
		
		// kill drag operation if in progress (i.e. from onDataUpdate)
		this.cancelGridDrag( this.div.find('div.data_grid') );
		
		// use monitors in app cache
		this.receive_monitors({
			code: 0,
			rows: app.monitors,
			list: { length: app.monitors.length }
		});
	}
	
	receive_monitors(resp) {
		// receive all monitors from server, render them sorted
		var self = this;
		var html = '';
		
		if (!resp.rows) resp.rows = [];
		this.monitors = resp.rows;
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.monitors;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .monitor_grid in responsive.css.
		var grid_opts = {
			id: 't_ml_monitors',
			rows: this.monitors,
			class: 'data_grid monitor_grid',
			grid_template_columns: 'min-content auto auto auto auto auto auto'
		};
		
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var actions = [];
			if (app.hasPrivilege('edit_monitors')) actions.push( '<button class="link" onClick="$P().edit_monitor('+idx+')"><b>' + config.ui.links.edit + '</b></button>' );
			if (app.hasPrivilege('delete_monitors')) actions.push( '<button class="link danger" onClick="$P().delete_monitor('+idx+')"><b>' + config.ui.links.delete + '</b></button>' );
			
			var tds = [
				'<div class="td_drag_handle" draggable="true" title="' + encode_attrib_entities(config.ui.tooltips.drag_to_reorder) + '"><i class="mdi mdi-drag-horizontal"></i></div>',
				'<b>' + self.getNiceMonitor(item, app.hasPrivilege('edit_monitors')) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				self.getNiceGroupList(item.groups, config.ui.menu_bits.generic_all),
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="'+self.getNiceDateTimeText(item.created)+'">'+self.getNiceDate(item.created)+'</span>',
				actions.join(' | ')
			];
			
			if (!item.display) tds.className = 'disabled';
			return tds;
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_monitors', 'edit_monitors')) html += '<div class="button mobile_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>' + config.ui.buttons.import_file + '</span></div>';
			html += '<div class="button mobile_collapse" onClick="$P().do_sort()"><i class="mdi mdi-sort">&nbsp;</i><span>' + config.ui.buttons.sort_items + '</span></div>';
			html += '<div class="button secondary mobile_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>' + config.ui.buttons.revision_history + '</span></div>';
			if (app.hasPrivilege('create_monitors')) html += '<div class="button default" id="btn_new" onClick="$P().edit_monitor(-1)"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>' + config.ui.buttons.new_monitor + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
		
		this.setupDraggableGrid({
			table_sel: this.div.find('div.data_grid'), 
			handle_sel: 'div.td_drag_handle', 
			drag_ghost_sel: 'div:nth-child(2)', 
			drag_ghost_x: 5, 
			drag_ghost_y: 10, 
			callback: this.monitor_move.bind(this)
		});
	}
	
	monitor_move($rows) {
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
		app.api.post( 'app/multi_update_monitor', data, function(resp) {
			// done
		} );
	}
	
	do_sort() {
		// pop dialog to allow the user to select a single-time sort
		var self = this;
		var btn = ['sort', config.ui.buttons.apply_sort];
		var html = '';
		
		html += `<div class="dialog_intro">${config.ui.intros.sort_monitors}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// sort options
		html += this.getFormRow({
			id: 'd_ml_sort',
			content: this.getFormMenuSingle({
				id: 'fe_ml_sort',
				value: ''
			})
		});
		
		html += '</div>';
		
		Dialog.confirm( 'sort_monitors', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var sort_method = $('#fe_ml_sort').val();
			var monitors = deep_copy_object( self.monitors );
			
			// perform sort on temp copy
			switch (sort_method) {
				case 'title_asc':
					monitors.sort( function(a, b) {
						return a.title.toLowerCase().localeCompare( b.title.toLowerCase() );
					} );
				break;
				
				case 'title_desc':
					monitors.sort( function(a, b) {
						return b.title.toLowerCase().localeCompare( a.title.toLowerCase() );
					} );
				break;
				
				case 'author_asc':
					monitors.sort( function(a, b) {
						return a.username.toLowerCase().localeCompare( b.username.toLowerCase() );
					} );
				break;
				
				case 'author_desc':
					monitors.sort( function(a, b) {
						return b.username.toLowerCase().localeCompare( a.username.toLowerCase() );
					} );
				break;
				
				case 'date_desc':
					sort_by( monitors, 'created', { type: 'number', dir: -1 } );
				break;
				
				case 'date_asc':
					sort_by( monitors, 'created', { type: 'number', dir: 1 } );
				break;
			} // switch
			
			// compose request for multi_update_monitor api
			var req = {
				items: monitors.map( function(monitor, idx) {
					return { id: monitor.id, sort_order: idx };
				} )
			};
			
			Dialog.showProgress( 1.0, 'sort_monitors' );
			
			app.api.post( 'app/multi_update_monitor', req, function(resp) {
				Dialog.hideProgress();
				if (!self.active) return; // sanity
				
				app.showMessage('success', 'monitors_sorted');
			} ); // api.post
		}); // Dialog.confirm
		
		SingleSelect.init( $('#fe_ml_sort') );
		Dialog.autoResize();
	}
	
	edit_monitor(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Monitors?sub=edit&id=' + this.monitors[idx].id );
		else Nav.go( '#Monitors?sub=new' );
	}
	
	delete_monitor(idx) {
		// delete monitor from search results
		this.monitor = this.monitors[idx];
		this.show_delete_monitor_dialog();
	}
	
	go_history() {
		Nav.go( '#Monitors?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([
			'monitor_list',
			'monitor_revision_history'
		]);
		app.setWindowTitle( config.ui.titles.monitor_revision_history );
		
		this.goRevisionHistory({
			activityType: 'monitors',
			itemKey: 'monitor',
			editPageID: 'Monitors',
			itemMenu: {
				label: '<i class="icon mdi mdi-chart-areaspline">&nbsp;</i>' + config.ui.labels.monitor_filter,
				options: [['', config.ui.menu_bits.any_monitor]].concat( app.monitors ),
				default_icon: 'chart-line'
			}
		});
	}
	
	gosub_new(args) {
		// create new monitor
		var html = '';
		app.setWindowTitle('new_monitor');
		
		app.setHeaderNav([
			'monitor_list',
			'new_monitor'
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_monitor;
			html += `<div class="box_subtitle"><a href="#Monitors?sub=list">${config.ui.links.back_to_monitor_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		if (this.clone) {
			this.monitor = this.clone;
			delete this.clone;
			app.showMessage('info', 'monitor_clone_draft', 8);
		}
		else {
			this.monitor = {
				"id": "",
				"title": "",
				"source": "",
				"data_type": "float",
				"suffix": "",
				"groups": [],
				"display": true,
				"min_vert_scale": 0
			};
		}
		
		html += this.get_monitor_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button phone_collapse" onClick="$P().cancel_monitor_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.cancel + '</span></div>';
			html += '<div class="button secondary phone_collapse" onClick="$P().do_test_monitor()"><i class="mdi mdi-test-tube">&nbsp;</i><span>' + config.ui.buttons.test + '</span></div>';
			html += '<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>' + config.ui.buttons.export + '</span></div>';
			html += '<div class="button save" id="btn_save" onClick="$P().do_new_monitor()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.create_monitor + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_em_icon, #fe_em_data_type') );
		MultiSelect.init( this.div.find('select[multiple]') );
		$('#fe_em_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_monitor_edit() {
		// cancel editing monitor and return to list
		$('.button.save').removeClass('primary');
		Nav.go( '#Monitors?sub=list' );
	}
	
	do_new_monitor(force) {
		// create new monitor
		app.clearError();
		var monitor = this.get_monitor_form_json();
		if (!monitor) return; // error
		
		this.monitor = monitor;
		
		Dialog.showProgress( 1.0, 'create_monitor' );
		app.api.post( 'app/create_monitor', monitor, this.new_monitor_finish.bind(this) );
	}
	
	new_monitor_finish(resp) {
		// new monitor created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Monitors?sub=list');
		app.showMessage('success', 'monitor_created');
	}
	
	gosub_edit(args) {
		// edit monitor subpage
		this.loading();
		app.api.post( 'app/get_monitor', { id: args.id }, this.receive_monitor.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_monitor(resp) {
		// edit existing monitor
		var html = '';
		
		if (this.args.rollback && this.rollbackData) {
			resp.monitor = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.monitor.revision }));
		}
		
		this.monitor = resp.monitor;
		if (!this.active) return; // sanity
		
		app.setWindowTitle( substitute(config.ui.titles.edit_monitor, { title: this.monitor.title }) );
		
		app.setHeaderNav([
			'monitor_list',
			{ icon: this.monitor.icon || 'chart-line', title: encode_entities(this.monitor.title) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += '<div class="button icon right secondary" title="' + encode_attrib_entities(config.ui.tooltips.revision_history) + '" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>';
			html += config.ui.titles.edit_monitor_details;
			html += `<div class="box_subtitle"><a href="#Monitors?sub=list">${config.ui.links.back_to_monitor_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_monitor_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button cancel mobile_collapse" onClick="$P().cancel_monitor_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.close + '</span></div>';
			html += '<div class="button danger mobile_collapse" onClick="$P().show_delete_monitor_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>' + config.ui.buttons.delete + '</span></div>';
			html += '<div class="button secondary mobile_collapse" onClick="$P().do_clone()"><i class="mdi mdi-content-copy">&nbsp;</i><span>' + config.ui.buttons.clone + '</span></div>';
			html += '<div class="button secondary mobile_collapse" onClick="$P().do_test_monitor()"><i class="mdi mdi-test-tube">&nbsp;</i><span>' + config.ui.buttons.test + '</span></div>';
			html += '<div class="button secondary mobile_hide" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>' + config.ui.buttons.export + '</span></div>';
			// html += '<div class="button secondary mobile_hide" onClick="$P().go_edit_history()"><i class="mdi mdi-history">&nbsp;</i><span>' + config.ui.buttons.history + '</span></div>';
			html += '<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_monitor()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.save_changes + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_em_icon, #fe_em_data_type') );
		MultiSelect.init( this.div.find('select[multiple]') );
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('monitor');
	}
	
	do_clone() {
		// make copy of monitor and jump over to new
		app.clearError();
		var monitor = this.get_monitor_form_json();
		if (!monitor) return; // error
		
		var clone = deep_copy_object(monitor);
		clone.title = substitute(config.ui.titles.copy_of, { title: clone.title });
		delete clone.id;
		delete clone.created;
		delete clone.modified;
		delete clone.revision;
		delete clone.username;
		
		this.clone = clone;
		$('.button.save').removeClass('primary');
		Nav.go('Monitors?sub=new');
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var monitor = this.get_monitor_form_json();
		if (!monitor) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.monitor.name,
			dataType: 'monitor',
			api: this.args.id ? 'update_monitor' : 'create_monitor',
			data: monitor
		});
	}
	
	go_edit_history() {
		Nav.go( '#Monitors?sub=history&id=' + this.monitor.id );
	}
	
	do_save_monitor() {
		// save changes to monitor
		app.clearError();
		var monitor = this.get_monitor_form_json();
		if (!monitor) return; // error
		
		this.monitor = monitor;
		
		Dialog.showProgress( 1.0, 'save_monitor' );
		app.api.post( 'app/update_monitor', monitor, this.save_monitor_finish.bind(this) );
	}
	
	save_monitor_finish(resp) {
		// new monitor saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'Monitors?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'monitor_saved');
	}
	
	show_delete_monitor_dialog() {
		// show dialog confirming monitor delete action
		var self = this;
		
		var message = substitute(config.ui.messages.monitor_delete_confirm, { title: encode_entities(this.monitor.title) });
		Dialog.confirmDanger( 'delete_monitor', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_monitor' );
				app.api.post( 'app/delete_monitor', self.monitor, self.delete_monitor_finish.bind(self) );
			}
		} );
	}
	
	delete_monitor_finish(resp) {
		// finished deleting monitor
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Monitors?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.monitor_deleted, { title: encode_entities(this.monitor.title) }));
	}
	
	get_monitor_edit_html() {
		// get html for editing an monitor (or creating a new one)
		var html = '';
		var monitor = this.monitor;
		
		if (monitor.id) {
			// monitor id
			html += this.getFormRow({
				id: 'd_em_id',
				content: this.getFormText({
					id: 'fe_em_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: monitor.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_em_title',
			content: this.getFormText({
				id: 'fe_em_title',
				spellcheck: 'false',
				value: monitor.title
			})
		});
		
		// status
		html += this.getFormRow({
			id: 'd_em_display',
			content: this.getFormCheckbox({
				id: 'fe_em_display',
				checked: monitor.display
			})
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_em_icon',
			content: this.getFormMenuSingle({
				id: 'fe_em_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: monitor.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// groups
		html += this.getFormRow({
			id: 'd_em_groups',
			content: this.getFormMenuMulti({
				id: 'fe_em_groups',
				options: app.groups,
				values: monitor.groups,
				default_icon: 'server-network',
				'data-hold': 1
				// 'data-shrinkwrap': 1
			})
		});
		
		// data source
		html += this.getFormRow({
			id: 'd_em_source',
			content: this.getFormText({
				id: 'fe_em_source',
				class: 'monospace',
				spellcheck: 'false',
				value: monitor.source
			}),
			suffix: `<div class="form_suffix_icon mdi mdi-database-search-outline" title="${encode_attrib_entities(config.ui.tooltips.server_data_explorer)}" onClick="$P().openServerDataExplorer(this)"></div>`
		});
		
		// data match
		html += this.getFormRow({
			id: 'd_em_data_match',
			content: this.getFormText({
				id: 'fe_em_data_match',
				class: 'monospace',
				spellcheck: 'false',
				value: monitor.data_match
			})
		});
		
		// data type
		html += this.getFormRow({
			id: 'd_em_data_type',
			content: this.getFormMenuSingle({
				id: 'fe_em_data_type',
				value: monitor.data_type
			})
		});
		
		// delta features
		var feats = [];
		if (monitor.delta) {
			feats.push('delta');
			if (monitor.delta_min_value === 0) feats.push('delta_min');
			if (monitor.divide_by_delta) feats.push('delta_div');
		}
		
		html += this.getFormRow({
			id: 'd_em_delta',
			content: this.getFormMenuMulti({
				id: 'fe_em_delta',
				values: feats,
				default_icon: 'delta',
				'data-hold': 1
				// 'data-shrinkwrap': 1
			})
		});
		
		// min_vert_scale
		html += this.getFormRow({
			id: 'd_em_min_vert_scale',
			content: this.getFormText({
				id: 'fe_em_min_vert_scale',
				type: 'number',
				spellcheck: 'false',
				maxlength: 32,
				min: 0,
				step: 0.1,
				value: monitor.min_vert_scale || 0
			})
		});
		
		// suffix
		html += this.getFormRow({
			id: 'd_em_suffix',
			content: this.getFormText({
				id: 'fe_em_suffix',
				spellcheck: 'false',
				value: monitor.suffix
			})
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_em_notes',
			content: this.getFormTextarea({
				id: 'fe_em_notes',
				rows: 5,
				value: monitor.notes
			})
		});
		
		return html;
	}
	
	get_monitor_form_json() {
		// get api key elements from form, used for new or edit
		var monitor = this.monitor;
		
		monitor.title = $('#fe_em_title').val().trim();
		monitor.display = $('#fe_em_display').is(':checked') ? true : false;
		monitor.icon = $('#fe_em_icon').val();
		monitor.groups = $('#fe_em_groups').val();
		monitor.source = $('#fe_em_source').val();
		monitor.data_match = $('#fe_em_data_match').val();
		monitor.data_type = $('#fe_em_data_type').val();
		monitor.min_vert_scale = Number( $('#fe_em_min_vert_scale').val() ); // blank means automatic (0)
		monitor.suffix = $('#fe_em_suffix').val();
		monitor.notes = $('#fe_em_notes').val();
		
		// min_vert_scale should be 1+ for integers, if not set
		if ((monitor.min_vert_scale < 1) && (monitor.data_type == 'integer')) monitor.min_vert_scale = 1;
		
		var feats = $('#fe_em_delta').val();
		monitor.delta = false;
		monitor.delta_min_value = false;
		monitor.divide_by_delta = false;
		
		if (feats.length) {
			if (feats.includes('delta')) monitor.delta = true;
			if (feats.includes('delta_min')) monitor.delta_min_value = 0;
			if (feats.includes('delta_div')) monitor.divide_by_delta = true;
		}
		
		if (monitor.data_match) {
			// test regexp, as it was entered by a user
			try { new RegExp(monitor.data_match); }
			catch(err) {
				return app.badField('#fe_em_data_match', null, { error: encode_entities(String(err)) });
			}
		}
		
		if (!monitor.title.length) {
			return app.badField('#fe_em_title');
		}
		if (!monitor.source.length) {
			return app.badField('#fe_em_source');
		}
		
		return monitor;
	}
	
	do_test_monitor() {
		// open dialog for testing monitor on select server
		var self = this;
		var html = '';
		
		app.clearError();
		var monitor = this.get_monitor_form_json();
		if (!monitor) return; // error
		
		var servers = this.getCategorizedServers(true);
		if (!servers.length) return app.doError('sde_no_servers');
		
		html += `<div class="dialog_intro">${config.ui.intros.test_monitor}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// server picker
		html += this.getFormRow({
			id: 'd_ex_server',
			content: this.getFormMenuSingle({
				id: 'fe_ex_server',
				options: servers,
				value: app.getPref('stm_server') || app.getPref('sde_server') || '',
				default_icon: 'router-network'
			})
		});
		
		// result
		html += this.getFormRow({
			id: 'd_emd_result',
			label: substitute(config.ui.pages.Monitors.d_emd_result.label, { title: encode_entities(monitor.title) }),
			content: `<div id="d_emd_form_result" class="form_result">...</div>`
		});
		
		html += '</div>'; // dialog_box_content
		
		var buttons_html = "";
		buttons_html += `<div id="btn_emd_retry" class="button"><i class="mdi mdi-refresh">&nbsp;</i>${config.ui.buttons.retry}</div>`;
		buttons_html += `<div class="button primary" onClick="Dialog.hide()"><i class="mdi mdi-close-circle-outline">&nbsp;</i>${config.ui.buttons.close}</div>`;
		
		Dialog.showSimpleDialog('test_monitor', html, buttons_html);
		
		SingleSelect.init('#fe_ex_server');
		
		$('#fe_ex_server').on('change', function() {
			var id = $(this).val();
			if (!id) return; // sanity
			app.setPref('stm_server', id);
			
			$('#d_emd_form_result').removeClass().addClass('form_result').html('...');
			app.clearError();
			
			// now test monitor
			app.api.post( 'app/test_monitor', { ...monitor, server: id }, function(resp) {
				if (resp.fail) {
					$('#d_emd_form_result').addClass('invalid').html( `<i class="mdi mdi-alert-decagram-outline"></i><b>${config.ui.pages.Monitors.test_no_value}</b>` );
					return;
				}
				
				var value = '<i class="mdi mdi-check-circle-outline"></i><b>' + resp.value + '</b>';
				if (monitor.data_type == 'bytes') value += ' (' + get_text_from_bytes(resp.value) + ')';
				$('#d_emd_form_result').addClass('success').html(value);
				
				// apply flash effect
				if (!$('#d_emd_form_result').hasClass('iflash')) {
					$('#d_emd_form_result').addClass('iflash');
					setTimeout( function() { $('#d_emd_form_result').removeClass('iflash'); }, 1500 );
				}
			} ); // api.get
		}); // on change
		
		$('#btn_emd_retry').on('click', function() {
			// retry the op
			$('#d_emd_form_result').html('...');
			$('#fe_ex_server').trigger('change');
		});
		
		// trigger change to load first server
		$('#fe_ex_server').trigger('change');
	}
	
	onDataUpdate(key, data) {
		// refresh list if monitors were updated
		if ((key == 'monitors') && (this.args.sub == 'list')) this.gosub_list(this.args);
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		this.cleanupRevHistory();
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
